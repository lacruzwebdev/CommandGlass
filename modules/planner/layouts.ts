// Source coordinates are normalized anchor centers, before mirroring.
export default [
  {
    "references": [
      "https://vkbsimcontrollers.com/products/gnx-scg-add-on-grip-us",
      "https://flightsimcontrols.com/product/scg-kosmosima-premium-stand-alone-grip-gladiator/",
      "https://cdn.shopify.com/s/files/1/0808/7827/2731/files/VKB-Gladiator-SCG-RH-v1.0_71140459-4b6c-4cf9-80f9-017d48a7b6f2.pdf?v=1769327113",
      "https://cdn.shopify.com/s/files/1/0808/7827/2731/files/VKB-Gladiator-SCG-LH-v1.0_7b163c32-85ad-493a-ad90-2d281f285b9e.pdf?v=1769327113"
    ],
    "zones": [
      "trigger",
      "rapid-fire",
      "a1",
      "a2",
      "a3",
      "a4",
      "b1",
      "c1",
      "d1",
      "twist"
    ],
    "views": [
      {
        "id": "thumb",
        "name": "Thumb hat and grip face",
        "image": "planner/vkb-gnx-scg-premium-thumb-cutout.png",
        "hotspots": [
          {
            "controlId": "a1-press",
            "x": 0.3741,
            "y": 0.1315,
            "width": 0.0704,
            "height": 0.0593,
            "zone": "a1"
          },
          {
            "controlId": "a2",
            "x": 0.3685,
            "y": 0.2241,
            "width": 0.0593,
            "height": 0.0556,
            "zone": "a2"
          },
          {
            "controlId": "a3-press",
            "x": 0.4537,
            "y": 0.1981,
            "width": 0.0815,
            "height": 0.0722,
            "zone": "a3"
          },
          {
            "controlId": "a4-press",
            "x": 0.5019,
            "y": 0.1278,
            "width": 0.0704,
            "height": 0.0667,
            "zone": "a4"
          },
          {
            "controlId": "c1-press",
            "x": 0.4315,
            "y": 0.4074,
            "width": 0.0926,
            "height": 0.0741,
            "zone": "c1"
          }
        ]
      },
      {
        "id": "face",
        "name": "Grip face and twist",
        "image": "planner/vkb-gnx-scg-premium-face-cutout.png",
        "hotspots": [
          {
            "controlId": "a1-press",
            "x": 0.387,
            "y": 0.1204,
            "width": 0.0704,
            "height": 0.063,
            "zone": "a1"
          },
          {
            "controlId": "a2",
            "x": 0.363,
            "y": 0.2148,
            "width": 0.063,
            "height": 0.0611,
            "zone": "a2"
          },
          {
            "controlId": "a3-press",
            "x": 0.4556,
            "y": 0.1889,
            "width": 0.0833,
            "height": 0.0704,
            "zone": "a3"
          },
          {
            "controlId": "a4-press",
            "x": 0.5296,
            "y": 0.1093,
            "width": 0.0685,
            "height": 0.0648,
            "zone": "a4"
          },
          {
            "controlId": "twist",
            "x": 0.4796,
            "y": 0.7667,
            "width": 0.1407,
            "height": 0.0463,
            "zone": "twist"
          }
        ]
      },
      {
        "id": "index",
        "name": "B1 and trigger side",
        "image": "planner/vkb-gnx-scg-premium-index-cutout.png",
        "hotspots": [
          {
            "controlId": "b1",
            "x": 0.7259,
            "y": 0.2481,
            "width": 0.0537,
            "height": 0.0593,
            "zone": "b1"
          },
          {
            "controlId": "rapid-fire-up",
            "x": 0.713,
            "y": 0.3296,
            "width": 0.0519,
            "height": 0.0574,
            "zone": "rapid-fire"
          },
          {
            "controlId": "trigger-first",
            "x": 0.6222,
            "y": 0.3667,
            "width": 0.0704,
            "height": 0.0889,
            "zone": "trigger"
          }
        ]
      },
      {
        "id": "trigger",
        "name": "Main trigger and pinky",
        "image": "planner/vkb-gnx-scg-premium-trigger-cutout.png",
        "hotspots": [
          {
            "controlId": "rapid-fire-up",
            "x": 0.487,
            "y": 0.3833,
            "width": 0.0796,
            "height": 0.0741,
            "zone": "rapid-fire"
          },
          {
            "controlId": "trigger-first",
            "x": 0.487,
            "y": 0.4481,
            "width": 0.063,
            "height": 0.0556,
            "zone": "trigger"
          },
          {
            "controlId": "d1",
            "x": 0.5481,
            "y": 0.6852,
            "width": 0.0611,
            "height": 0.0593,
            "zone": "d1"
          }
        ]
      }
    ],
    "controls": [
      {
        "id": "trigger-first",
        "name": "Main trigger first detent",
        "kind": "Button",
        "zone": "trigger"
      },
      {
        "id": "trigger-second",
        "name": "Main trigger second detent",
        "kind": "Button",
        "zone": "trigger"
      },
      {
        "id": "rapid-fire-up",
        "name": "Rapid Fire Trigger up",
        "kind": "Button",
        "zone": "rapid-fire"
      },
      {
        "id": "rapid-fire-down",
        "name": "Rapid Fire Trigger down",
        "kind": "Button",
        "zone": "rapid-fire"
      },
      {
        "id": "a1-press",
        "name": "A1 ministick press",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a1-up",
        "name": "A1 ministick POV up",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a1-right",
        "name": "A1 ministick POV right",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a1-down",
        "name": "A1 ministick POV down",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a1-left",
        "name": "A1 ministick POV left",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a1-x",
        "name": "A1 ministick horizontal axis",
        "kind": "Axis",
        "zone": "a1"
      },
      {
        "id": "a1-y",
        "name": "A1 ministick vertical axis",
        "kind": "Axis",
        "zone": "a1"
      },
      {
        "id": "a2",
        "name": "A2 red face button",
        "kind": "Button",
        "zone": "a2"
      },
      {
        "id": "a3-press",
        "name": "A3 center hat press",
        "kind": "Button",
        "zone": "a3"
      },
      {
        "id": "a3-up",
        "name": "A3 center hat up",
        "kind": "Button",
        "zone": "a3"
      },
      {
        "id": "a3-right",
        "name": "A3 center hat right",
        "kind": "Button",
        "zone": "a3"
      },
      {
        "id": "a3-down",
        "name": "A3 center hat down",
        "kind": "Button",
        "zone": "a3"
      },
      {
        "id": "a3-left",
        "name": "A3 center hat left",
        "kind": "Button",
        "zone": "a3"
      },
      {
        "id": "a4-press",
        "name": "A4 upper outer hat press",
        "kind": "Button",
        "zone": "a4"
      },
      {
        "id": "a4-up",
        "name": "A4 upper outer hat up",
        "kind": "Button",
        "zone": "a4"
      },
      {
        "id": "a4-right",
        "name": "A4 upper outer hat right",
        "kind": "Button",
        "zone": "a4"
      },
      {
        "id": "a4-down",
        "name": "A4 upper outer hat down",
        "kind": "Button",
        "zone": "a4"
      },
      {
        "id": "a4-left",
        "name": "A4 upper outer hat left",
        "kind": "Button",
        "zone": "a4"
      },
      {
        "id": "b1",
        "name": "B1 index button",
        "kind": "Button",
        "zone": "b1"
      },
      {
        "id": "c1-press",
        "name": "C1 side hat press",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "c1-up",
        "name": "C1 side hat up",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "c1-right",
        "name": "C1 side hat right",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "c1-down",
        "name": "C1 side hat down",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "c1-left",
        "name": "C1 side hat left",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "d1",
        "name": "D1 pinky button",
        "kind": "Button",
        "zone": "d1"
      },
      {
        "id": "twist",
        "name": "Grip twist axis",
        "kind": "Axis",
        "zone": "twist"
      }
    ]
  },
  {
    "references": [
      "https://vkbsimcontrollers.com/products/gnx-sem-side-extension-module-us",
      "https://cdn.shopify.com/s/files/1/0808/7827/2731/files/VKB-SEM-v1.0.pdf?v=1769327122"
    ],
    "zones": [
      "a1",
      "a2",
      "b1",
      "b2",
      "b3",
      "c1",
      "start",
      "sw1",
      "sw2",
      "mode-selector",
      "flaps",
      "gear"
    ],
    "views": [
      {
        "id": "front",
        "name": "Front panel",
        "image": "planner/vkb-gnx-sem-front.png",
        "source": "https://vkbsimcontrollers.com/cdn/shop/files/14_SEM_4SH_750_1.webp?v=1769865326",
        "hotspots": [
          {
            "controlId": "a1",
            "x": 0.304,
            "y": 0.324,
            "width": 0.051,
            "height": 0.032,
            "zone": "a1"
          },
          {
            "controlId": "a2",
            "x": 0.3,
            "y": 0.363,
            "width": 0.051,
            "height": 0.033,
            "zone": "a2"
          },
          {
            "controlId": "start",
            "x": 0.343,
            "y": 0.444,
            "width": 0.049,
            "height": 0.038,
            "zone": "start"
          },
          {
            "controlId": "b1",
            "x": 0.437,
            "y": 0.446,
            "width": 0.055,
            "height": 0.05,
            "zone": "b1"
          },
          {
            "controlId": "b2",
            "x": 0.511,
            "y": 0.446,
            "width": 0.055,
            "height": 0.05,
            "zone": "b2"
          },
          {
            "controlId": "b3",
            "x": 0.585,
            "y": 0.446,
            "width": 0.054,
            "height": 0.05,
            "zone": "b3"
          },
          {
            "controlId": "sw1-up",
            "x": 0.455,
            "y": 0.352,
            "width": 0.058,
            "height": 0.08,
            "zone": "sw1"
          },
          {
            "controlId": "sw2-up",
            "x": 0.542,
            "y": 0.352,
            "width": 0.058,
            "height": 0.08,
            "zone": "sw2"
          },
          {
            "controlId": "c1",
            "x": 0.52,
            "y": 0.589,
            "width": 0.056,
            "height": 0.056,
            "zone": "c1"
          },
          {
            "controlId": "mode-1",
            "x": 0.376,
            "y": 0.58,
            "width": 0.09,
            "height": 0.087,
            "zone": "mode-selector"
          },
          {
            "controlId": "flaps-1",
            "x": 0.7,
            "y": 0.28,
            "width": 0.125,
            "height": 0.076,
            "zone": "flaps"
          },
          {
            "controlId": "gear-up",
            "x": 0.702,
            "y": 0.574,
            "width": 0.063,
            "height": 0.073,
            "zone": "gear"
          }
        ]
      },
      {
        "id": "angled",
        "name": "Levers and switches",
        "image": "planner/vkb-gnx-sem-angled.png",
        "source": "https://vkbsimcontrollers.com/cdn/shop/files/14_SEM_4SH_750_1_2.webp?v=1769865326",
        "hotspots": [
          {
            "controlId": "a1",
            "x": 0.279,
            "y": 0.412,
            "width": 0.059,
            "height": 0.04,
            "zone": "a1"
          },
          {
            "controlId": "a2",
            "x": 0.33,
            "y": 0.451,
            "width": 0.058,
            "height": 0.038,
            "zone": "a2"
          },
          {
            "controlId": "start",
            "x": 0.448,
            "y": 0.5,
            "width": 0.046,
            "height": 0.042,
            "zone": "start"
          },
          {
            "controlId": "b1",
            "x": 0.515,
            "y": 0.461,
            "width": 0.055,
            "height": 0.054,
            "zone": "b1"
          },
          {
            "controlId": "b2",
            "x": 0.567,
            "y": 0.434,
            "width": 0.055,
            "height": 0.049,
            "zone": "b2"
          },
          {
            "controlId": "b3",
            "x": 0.62,
            "y": 0.404,
            "width": 0.057,
            "height": 0.048,
            "zone": "b3"
          },
          {
            "controlId": "sw1-up",
            "x": 0.415,
            "y": 0.383,
            "width": 0.096,
            "height": 0.071,
            "zone": "sw1"
          },
          {
            "controlId": "sw2-up",
            "x": 0.482,
            "y": 0.353,
            "width": 0.091,
            "height": 0.074,
            "zone": "sw2"
          },
          {
            "controlId": "c1",
            "x": 0.655,
            "y": 0.567,
            "width": 0.045,
            "height": 0.073,
            "zone": "c1"
          },
          {
            "controlId": "mode-1",
            "x": 0.571,
            "y": 0.617,
            "width": 0.102,
            "height": 0.082,
            "zone": "mode-selector"
          },
          {
            "controlId": "flaps-1",
            "x": 0.619,
            "y": 0.22,
            "width": 0.118,
            "height": 0.091,
            "zone": "flaps"
          },
          {
            "controlId": "gear-up",
            "x": 0.792,
            "y": 0.476,
            "width": 0.1,
            "height": 0.035,
            "zone": "gear"
          }
        ]
      }
    ],
    "controls": [
      {
        "id": "a1",
        "name": "A1 button",
        "kind": "Button",
        "zone": "a1"
      },
      {
        "id": "a2",
        "name": "A2 button",
        "kind": "Button",
        "zone": "a2"
      },
      {
        "id": "b1",
        "name": "B1 button",
        "kind": "Button",
        "zone": "b1"
      },
      {
        "id": "b2",
        "name": "B2 button",
        "kind": "Button",
        "zone": "b2"
      },
      {
        "id": "b3",
        "name": "B3 button",
        "kind": "Button",
        "zone": "b3"
      },
      {
        "id": "c1",
        "name": "C1 button",
        "kind": "Button",
        "zone": "c1"
      },
      {
        "id": "start",
        "name": "Start button",
        "kind": "Button",
        "zone": "start"
      },
      {
        "id": "sw1-up",
        "name": "SW1 up",
        "kind": "Button",
        "zone": "sw1"
      },
      {
        "id": "sw1-press",
        "name": "SW1 center press",
        "kind": "Button",
        "zone": "sw1"
      },
      {
        "id": "sw1-down",
        "name": "SW1 down",
        "kind": "Button",
        "zone": "sw1"
      },
      {
        "id": "sw2-up",
        "name": "SW2 up",
        "kind": "Button",
        "zone": "sw2"
      },
      {
        "id": "sw2-press",
        "name": "SW2 center press",
        "kind": "Button",
        "zone": "sw2"
      },
      {
        "id": "sw2-down",
        "name": "SW2 down",
        "kind": "Button",
        "zone": "sw2"
      },
      {
        "id": "mode-1",
        "name": "Mode dial position 1",
        "kind": "Button",
        "zone": "mode-selector"
      },
      {
        "id": "mode-2",
        "name": "Mode dial position 2",
        "kind": "Button",
        "zone": "mode-selector"
      },
      {
        "id": "mode-3",
        "name": "Mode dial position 3",
        "kind": "Button",
        "zone": "mode-selector"
      },
      {
        "id": "mode-4",
        "name": "Mode dial position 4",
        "kind": "Button",
        "zone": "mode-selector"
      },
      {
        "id": "flaps-1",
        "name": "Flaps lever position 1",
        "kind": "Button",
        "zone": "flaps"
      },
      {
        "id": "flaps-2",
        "name": "Flaps lever position 2",
        "kind": "Button",
        "zone": "flaps"
      },
      {
        "id": "flaps-3",
        "name": "Flaps lever position 3",
        "kind": "Button",
        "zone": "flaps"
      },
      {
        "id": "flaps-4",
        "name": "Flaps lever position 4",
        "kind": "Button",
        "zone": "flaps"
      },
      {
        "id": "flaps-axis",
        "name": "Flaps lever axis",
        "kind": "Axis",
        "zone": "flaps"
      },
      {
        "id": "gear-up",
        "name": "Landing gear lever up",
        "kind": "Button",
        "zone": "gear"
      },
      {
        "id": "gear-middle",
        "name": "Landing gear lever middle",
        "kind": "Button",
        "zone": "gear"
      },
      {
        "id": "gear-down",
        "name": "Landing gear lever down",
        "kind": "Button",
        "zone": "gear"
      },
      {
        "id": "gear-axis",
        "name": "Landing gear lever axis",
        "kind": "Axis",
        "zone": "gear"
      }
    ]
  }
];
