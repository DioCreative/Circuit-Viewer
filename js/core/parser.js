import { resolveCircuitGates } from './gateMetadata.js';

export function parseCoord(str) {
    if (!str) return { x: 0, y: 0 };
    const match = str.match(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/);
    if (!match) return { x: 0, y: 0 };
    return { x: parseInt(match[1], 10), y: parseInt(match[2], 10) };
}

export function sanitizeLogisimXML(rawText) {
    if (!rawText) return '';
    // 1. Remove UTF-8 BOM and invalid XML 1.0 control characters
    let text = rawText
        .replace(/^\uFEFF/, '')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .trim();

    // 2. Keep only from XML declaration or <project> root onwards
    const xmlDeclIdx = text.indexOf('<?xml');
    const projectIdx = text.indexOf('<project');
    if (xmlDeclIdx >= 0 && (projectIdx === -1 || xmlDeclIdx < projectIdx)) {
        text = text.slice(xmlDeclIdx);
    } else if (projectIdx > 0) {
        text = text.slice(projectIdx);
    }

    // 3. Trim any trailing garbage after </project>
    const closeIdx = text.lastIndexOf('</project>');
    if (closeIdx !== -1) {
        text = text.slice(0, closeIdx + '</project>'.length);
    }

    // 4. Escape stray unescaped ampersands (e.g., labels like "A&B")
    text = text.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
    return text;
}

export function parseLogisimXML(xmlText) {
    const parser = new DOMParser();
    const cleaned = sanitizeLogisimXML(xmlText);
    let doc = parser.parseFromString(cleaned, 'application/xml');

    // Retry without XML declaration if strict parsing failed (e.g., encoding mismatch)
    if (doc.querySelector('parsererror')) {
        const withoutDecl = cleaned.replace(/^<\?xml[\s\S]*?\?>\s*/i, '');
        const retryDoc = parser.parseFromString(withoutDecl, 'application/xml');
        if (!retryDoc.querySelector('parsererror')) {
            doc = retryDoc;
        } else {
            const errDetail = doc.querySelector('parsererror')?.textContent?.trim() || '';
            console.warn('Strict XML parse failed, using tolerant HTML fallback:', errDetail);

            // Expand self-closing XML tags (<wire .../>, <a .../>, <comp .../>) before HTML5 parsing
            const expanded = withoutDecl.replace(
                /<([a-zA-Z0-9_:-]+)((?:\s+[^>"']*(?:"[^"]*"|'[^']*'))*\s*)\/>/g,
                '<$1$2></$1>'
            );
            doc = parser.parseFromString(expanded, 'text/html');
        }
    }

    const circuitNodes = Array.from(doc.querySelectorAll('circuit'));
    if (circuitNodes.length === 0) {
        throw new Error('Nenhum elemento <circuit> válido encontrado no ficheiro .circ.');
    }

    return circuitNodes.map((cNode) => {
        const name = cNode.getAttribute('name') || 'main';
        const wires = [];
        const comps = [];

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

            comps.push({
                id: `comp-${idx}`,
                lib: compNode.getAttribute('lib'),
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

        const circuitObj = { name, wires, comps };
        resolveCircuitGates(circuitObj);
        return circuitObj;
    });
}