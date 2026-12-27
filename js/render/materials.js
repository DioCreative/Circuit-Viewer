import * as THREE from 'three';
import { state } from '../state.js';
import { THEMES } from '../theme.js';

const L = THEMES.light;

export const MATS = {
    wireNeutral: new THREE.MeshBasicMaterial({ color: L.wireNeutral }),
    wireHigh:    new THREE.MeshBasicMaterial({ color: L.wireHigh }),
    wireLow:     new THREE.MeshBasicMaterial({ color: L.wireLow }),

    gateFill:    new THREE.MeshStandardMaterial({ color: L.gateFill, roughness: 0.75, metalness: 0.05 }),
    gateOutline: new THREE.LineBasicMaterial({ color: L.gateOutline }),
    bubbleFill:  new THREE.MeshBasicMaterial({ color: L.bubbleFill }),
    mosBubbleFill: new THREE.MeshBasicMaterial({ color: L.mosBubbleFill }),

    pinBoxFill:  new THREE.MeshStandardMaterial({ color: L.pinFill, roughness: 0.7 }),
    pinBorder:   new THREE.LineBasicMaterial({ color: L.pinBorder }),
    pinBorderHi: new THREE.LineBasicMaterial({ color: L.pinBorderHi }),

    subBlockFill:   new THREE.MeshStandardMaterial({ color: L.subBlockFill, roughness: 0.7 }),
    subGroupBorder: new THREE.LineDashedMaterial({ color: L.subGroupBorder, dashSize: 0.45, gapSize: 0.25 }),

    // Moldura CMOS 100% opaca
    cmosFrameFill:   new THREE.MeshBasicMaterial({ color: L.cmosFrameFill, transparent: false, opacity: 1.0, depthWrite: true, side: THREE.DoubleSide }),
    cmosFrameBorder: new THREE.LineBasicMaterial({ color: L.cmosFrameBorder }),

    mosChannelNeutral: new THREE.MeshBasicMaterial({ color: L.mosNeutral }),
    mosChannelOn:      new THREE.MeshBasicMaterial({ color: L.mosOn }),
    mosChannelOff:     new THREE.MeshBasicMaterial({ color: L.mosOff }),
    hitBoxInvisible:   new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false }),
    gndDark:           new THREE.MeshBasicMaterial({ color: L.gnd })
};

export function applyThemeMaterials(dark) {
    state.isDarkRender = dark;
    const t = dark ? THEMES.dark : THEMES.light;

    MATS.wireNeutral.color.setHex(t.wireNeutral);
    MATS.wireHigh.color.setHex(t.wireHigh);
    MATS.wireLow.color.setHex(t.wireLow);

    MATS.gateFill.color.setHex(t.gateFill);
    MATS.gateFill.emissive.setHex(0x000000);
    MATS.gateOutline.color.setHex(t.gateOutline);
    MATS.bubbleFill.color.setHex(t.bubbleFill);
    MATS.mosBubbleFill.color.setHex(t.mosBubbleFill);

    MATS.pinBoxFill.color.setHex(t.pinFill);
    MATS.pinBoxFill.emissive.setHex(0x000000);
    MATS.pinBorder.color.setHex(t.pinBorder);
    MATS.pinBorderHi.color.setHex(t.pinBorderHi);

    MATS.subBlockFill.color.setHex(t.subBlockFill);
    MATS.subBlockFill.emissive.setHex(0x000000);
    MATS.subGroupBorder.color.setHex(t.subGroupBorder);

    MATS.cmosFrameFill.color.setHex(t.cmosFrameFill);
    MATS.cmosFrameFill.opacity = 1.0;
    MATS.cmosFrameBorder.color.setHex(t.cmosFrameBorder);

    MATS.mosChannelNeutral.color.setHex(t.mosNeutral);
    MATS.mosChannelOn.color.setHex(t.mosOn);
    MATS.mosChannelOff.color.setHex(t.mosOff);
    MATS.gndDark.color.setHex(t.gnd);
}

export function getSignalMat(val) {
    if (!state.isInteractive) return MATS.wireNeutral;
    return val ? MATS.wireHigh : MATS.wireLow;
}

export function getSignalRadius(val, baseR = 0.085) {
    if (!state.isInteractive) return baseR;
    return val ? baseR * 1.32 : baseR;
}