import * as THREE from 'three';
import { state } from '../state.js';

export const MATS = {
    wireNeutral: new THREE.MeshBasicMaterial({ color: 0x1f2937 }),
    wireHigh:    new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    wireLow:     new THREE.MeshBasicMaterial({ color: 0x1f2937 }),

    gateFill:    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 }),
    gateOutline: new THREE.LineBasicMaterial({ color: 0x111827 }),
    bubbleFill:  new THREE.MeshBasicMaterial({ color: 0xffffff }),
    mosBubbleFill: new THREE.MeshBasicMaterial({ color: 0xffffff }),

    pinBoxFill:  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    pinBorder:   new THREE.LineBasicMaterial({ color: 0x111827 }),
    pinBorderHi: new THREE.LineBasicMaterial({ color: 0xdc2626 }),

    subBlockFill:   new THREE.MeshStandardMaterial({ color: 0xf9fafb, roughness: 0.6 }),
    subGroupBorder: new THREE.LineDashedMaterial({ color: 0x6b7280, dashSize: 0.45, gapSize: 0.25 }),

    // Layer 2: Almost opaque white background so external wires behind Detailed View are ~10% faint
    cmosFrameFill:   new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.90, depthWrite: true, side: THREE.DoubleSide }),
    cmosFrameBorder: new THREE.LineBasicMaterial({ color: 0x9ca3af }),

    mosChannelNeutral: new THREE.MeshBasicMaterial({ color: 0x111827 }),
    mosChannelOn:      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    mosChannelOff:     new THREE.MeshBasicMaterial({ color: 0x9ca3af }),
    hitBoxInvisible:   new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false }),
    gndDark:           new THREE.MeshBasicMaterial({ color: 0x111827 })
};

export function applyThemeMaterials(dark) {
    state.isDarkRender = dark;
    if (dark) {
        MATS.wireNeutral.color.setHex(0xffffff);
        MATS.wireHigh.color.setHex(0xf87171);
        MATS.wireLow.color.setHex(0xffffff);

        MATS.gateFill.color.setHex(0xffffff);
        MATS.gateFill.emissive.setHex(0x555555);
        MATS.gateOutline.color.setHex(0xe5e7eb);
        MATS.bubbleFill.color.setHex(0xffffff);
        MATS.mosBubbleFill.color.setHex(0x0f1115);

        MATS.pinBoxFill.color.setHex(0xffffff);
        MATS.pinBoxFill.emissive.setHex(0x555555);
        MATS.pinBorder.color.setHex(0xe5e7eb);
        MATS.pinBorderHi.color.setHex(0xf87171);

        MATS.subBlockFill.color.setHex(0xffffff);
        MATS.subBlockFill.emissive.setHex(0x555555);
        MATS.subGroupBorder.color.setHex(0x9ca3af);

        MATS.cmosFrameFill.color.setHex(0x0f1115);
        MATS.cmosFrameFill.opacity = 0.92;
        MATS.cmosFrameBorder.color.setHex(0x9ca3af);

        MATS.mosChannelNeutral.color.setHex(0xffffff);
        MATS.mosChannelOn.color.setHex(0xf87171);
        MATS.mosChannelOff.color.setHex(0x6b7280);
        MATS.gndDark.color.setHex(0xffffff);
    } else {
        MATS.wireNeutral.color.setHex(0x1f2937);
        MATS.wireHigh.color.setHex(0xdc2626);
        MATS.wireLow.color.setHex(0x1f2937);

        MATS.gateFill.color.setHex(0xffffff);
        MATS.gateFill.emissive.setHex(0x000000);
        MATS.gateOutline.color.setHex(0x111827);
        MATS.bubbleFill.color.setHex(0xffffff);
        MATS.mosBubbleFill.color.setHex(0xffffff);

        MATS.pinBoxFill.color.setHex(0xffffff);
        MATS.pinBoxFill.emissive.setHex(0x000000);
        MATS.pinBorder.color.setHex(0x111827);
        MATS.pinBorderHi.color.setHex(0xdc2626);

        MATS.subBlockFill.color.setHex(0xf9fafb);
        MATS.subBlockFill.emissive.setHex(0x000000);
        MATS.subGroupBorder.color.setHex(0x6b7280);

        MATS.cmosFrameFill.color.setHex(0xffffff);
        MATS.cmosFrameFill.opacity = 0.90;
        MATS.cmosFrameBorder.color.setHex(0x9ca3af);

        MATS.mosChannelNeutral.color.setHex(0x111827);
        MATS.mosChannelOn.color.setHex(0xdc2626);
        MATS.mosChannelOff.color.setHex(0x9ca3af);
        MATS.gndDark.color.setHex(0x111827);
    }
}

export function getSignalMat(val) {
    if (!state.isInteractive) return MATS.wireNeutral;
    return val ? MATS.wireHigh : MATS.wireLow;
}

export function getSignalRadius(val, baseR = 0.085) {
    if (!state.isInteractive) return baseR;
    return val ? baseR * 1.32 : baseR;
}
