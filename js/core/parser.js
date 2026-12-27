import { resolveCircuitGates, resolveCircuitSubcircuits } from './gateMetadata.js';

export function parseCoord(str) {
    if (!str) return { x: 0, y: 0 };
    const match = str.match(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
    if (!match) return { x: 0, y: 0 };
    return { x: parseInt(match[1], 10), y: parseInt(match[2], 10) };
}

export function sanitizeLogisimXML(rawText) {
    if (!rawText) return '';
    let text = rawText
        .replace(/^\uFEFF/, '')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .trim();

    const xmlDeclIdx = text.indexOf('<?xml');
    const projectIdx = text.indexOf('<project');
    if (xmlDeclIdx >= 0 && (projectIdx === -1 || xmlDeclIdx < projectIdx)) {
        text = text.slice(xmlDeclIdx);
    } else if (projectIdx > 0) {
        text = text.slice(projectIdx);
    }

    const closeIdx = text.lastIndexOf('</project>');
    if (closeIdx !== -1) {
        text = text.slice(0, closeIdx + '</project>'.length);
    }

    text = text.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
    return text;
}

function parseCircuitAppearance(cNode) {
    const appearNode = cNode.querySelector('appear');
    if (!appearNode) return null;

    const anchorNode = appearNode.querySelector('circ-anchor');
    const anchor = anchorNode ? {
        x: parseFloat(anchorNode.getAttribute('x') || '0') + parseFloat(anchorNode.getAttribute('width') || '0') / 2,
        y: parseFloat(anchorNode.getAttribute('y') || '0') + parseFloat(anchorNode.getAttribute('height') || '0') / 2
    } : null;

    const ports = Array.from(appearNode.querySelectorAll('circ-port')).map((pNode) => {
        const w = parseFloat(pNode.getAttribute('width') || '8');
        const h = parseFloat(pNode.getAttribute('height') || '8');
        const x = parseFloat(pNode.getAttribute('x') || '0') + w / 2;
        const y = parseFloat(pNode.getAttribute('y') || '0') + h / 2;
        const pinAttr = pNode.getAttribute('pin') || '';
        const pinParts = pinAttr.split(',').map(s => parseInt(s.trim(), 10));
        return {
            x,
            y,
            pinLoc: pinParts.length === 2 && !isNaN(pinParts[0]) && !isNaN(pinParts[1])
                ? { x: pinParts[0], y: pinParts[1] }
                : null
        };
    });

    const rectNode = appearNode.querySelector('rect');
    const rect = rectNode ? {
        x: parseFloat(rectNode.getAttribute('x') || '0'),
        y: parseFloat(rectNode.getAttribute('y') || '0'),
        width: parseFloat(rectNode.getAttribute('width') || '30'),
        height: parseFloat(rectNode.getAttribute('height') || '30')
    } : null;

    if (!anchor && ports.length === 0) return null;
    return { anchor, ports, rect };
}

export function parseLogisimXML(xmlText, externalLibraries = null) {
    const parser = new DOMParser();
    const cleaned = sanitizeLogisimXML(xmlText);
    let doc = parser.parseFromString(cleaned, 'application/xml');

    if (doc.querySelector('parsererror')) {
        const withoutDecl = cleaned.replace(/^<\?xml[\s\S]*?\?>\s*/i, '');
        const retryDoc = parser.parseFromString(withoutDecl, 'application/xml');
        if (!retryDoc.querySelector('parsererror')) {
            doc = retryDoc;
        } else {
            const errDetail = doc.querySelector('parsererror')?.textContent?.trim() || '';
            console.warn('Strict XML parse failed, using tolerant HTML fallback:', errDetail);
            const expanded = withoutDecl.replace(
                /<([a-zA-Z0-9_:-]+)((?:\s+[^>"']*(?:"[^"]*"|'[^']*'))*\s*)\/>/g,
                '<$1$2></$1>'
            );
            doc = parser.parseFromString(expanded, 'text/html');
        }
    }

    // Ler bibliotecas externas referenciadas no ficheiro .circ (ex: <lib desc="file#outro.circ" name="7"/>)
    const externalLibs = {};
    Array.from(doc.querySelectorAll('lib')).forEach((libNode) => {
        const desc = libNode.getAttribute('desc') || '';
        const libName = libNode.getAttribute('name');
        if (libName !== null && desc.startsWith('file#')) {
            const rawPath = desc.slice(5).trim();
            const baseName = rawPath.split(/[\\/]/).pop() || rawPath;
            externalLibs[libName] = baseName;
        }
    });

    const circuitNodes = Array.from(doc.querySelectorAll('circuit'));
    if (circuitNodes.length === 0) {
        throw new Error('Nenhum elemento <circuit> válido encontrado no ficheiro .circ.');
    }

    const circuits = circuitNodes.map((cNode) => {
        const name = cNode.getAttribute('name') || 'main';
        const wires = [];
        const comps = [];
        const appear = parseCircuitAppearance(cNode);

        cNode.querySelectorAll('wire').forEach((wNode, idx) => {
            const from = parseCoord(wNode.getAttribute('from'));
            const to = parseCoord(wNode.getAttribute('to'));
            if (from.x !== to.x || from.y !== to.y) {
                wires.push({ id: `wire-${idx}`, from, to });
            }
        });

        cNode.querySelectorAll('comp').forEach((compNode, idx) => {
            const compName = compNode.getAttribute('name') || 'Unknown';
            const loc = parseCoord(compNode.getAttribute('loc'));
            const attrs = {};
            Array.from(compNode.children).forEach((child) => {
                if (child.tagName.toLowerCase() === 'a') {
                    const attrName = child.getAttribute('name');
                    const attrVal = child.getAttribute('val');
                    if (attrName !== null) attrs[attrName] = attrVal;
                }
            });

            const facing = attrs.facing || 'east';
            const defaultInputs = (compName === 'NOT Gate' || compName === 'Buffer') ? 1 : 2;
            const inputs = attrs.inputs ? parseInt(attrs.inputs, 10) : defaultInputs;
            const defaultSize = (compName === 'NOT Gate') ? 30 : (compName === 'Buffer' ? 20 : 50);
            const size = attrs.size ? parseInt(attrs.size, 10) : defaultSize;
            const isOutput = attrs.output === 'true' || compName === 'LED' || compName === 'Probe';
            const label = attrs.label || '';

            const libAttr = compNode.getAttribute('lib');
            const externalLibFile = (libAttr !== null && externalLibs[libAttr]) ? externalLibs[libAttr] : null;
            comps.push({
                id: `comp-${idx}`,
                lib: libAttr,
                externalLibFile,
                name: compName,
                loc,
                facing,
                inputs,
                size,
                isOutput,
                label,
                attrs
            });
        });

        const circuitObj = { name, wires, comps, appear, externalLibs };
        resolveCircuitGates(circuitObj);
        return circuitObj;
    });

    // Segunda passagem: resolver pinos e dimensões reais dos sub-circuitos
    resolveCircuitSubcircuits(circuits, externalLibraries);

    return circuits;
}