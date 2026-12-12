# SNS Foods — Continuous Cinematic Image Sequence Pipeline
## Production Asset Specification & Generation Prompts

### 1. Architectural Concept
**ONE GRAIN. ONE CAMERA. ONE CONTINUOUS JOURNEY.**
- **Hero Protagonist**: Single authentic Telangana Sona Masoori aged rice grain.
- **Silhouette**: Slender, gently curved, tapered pointed tips, subtle longitudinal ventral crease, natural translucent ivory pearlescence with faint golden subsurface undertones.
- **Camera Setup**: ARRI Alexa Mini LF look, Cooke Panchro /i Classic 65mm Macro Cine Lens, T2.3 shallow depth of field, natural anamorphic lens bokeh, warm 3400K golden hour sunlight transitioning smoothly into warm 3100K ambient rustic millhouse light.
- **Motion Principle**: Seamless continuous forward camera travel. The grain experiences multi-axis organic physics (longitudinal rotation, pitch tumble, lateral drift) while remaining the constant visual focal point.

---

### 2. Negative Constraints (Strictly Enforced)
`No CGI, no 3D render look, no video game graphics, no cartoon, no anime, no plastic or ceramic textures, no artificial specular glare, no glowing aura or magical dust trails, no sci-fi particles, no duplicate or morphing grains, no distorted banana/pillow shapes, no text overlays, no watermarks, no disconnected scene jumpcuts.`

---

### 3. Keyframe Manifest & Specifications

#### Frame 01 — Leaving the Harvest
- **Status**: GENERATED (`public/cinematic/frame-01-leaving-harvest.jpg`)
- **Composition**: Camera moving forward through the golden Godavari paddy stalks. The hero grain floats in macro focus in center-left, backlit by warm golden hour rays.
- **Prompt**:
  > Photorealistic macro cinema still. A single slender ivory Telangana Sona Masoori rice grain floating gently in the foreground with natural multi-axis tumble. The camera is moving forward past the golden sunlit rice paddy stalks receding into the soft bokeh background. Cinematic lighting, warm golden hour sun, macro photography, shallow depth of field, 8k resolution, authentic agricultural atmosphere. No CGI, no cartoon, no plastic, no artificial glow, no text, no watermarks.

#### Frame 02 — Moving Beyond the Vegetation
- **Status**: GENERATED (`public/cinematic/frame-02-beyond-vegetation.jpg`)
- **Composition**: Forward camera tracking continuation. The golden stalks blur rapidly past the periphery as the field clears. Hero grain has tumbled 45 degrees along its longitudinal axis.
- **Prompt**:
  > Photorealistic macro cinema still, direct continuation of Frame 01. The camera pushes forward past the final golden paddy stalks, which are now receding and blurring past the periphery. The same identifiable ivory long-grain rice grain (identical proportions, ivory color, subtle translucent surface texture and markings) is floating in the center-mid, naturally tumbling and tilted at an organic angle as it drifts forward. Golden hour warm sunlight continues from the top-right. No CGI, no cartoon, no plastic, no artificial glow, no text, no watermarks.

#### Frame 03 — Environmental Transition
- **Status**: GENERATED (`public/cinematic/frame-03-environmental-transition.jpg`)
- **Composition**: Ground transitions from paddy soil into a rustic sunlit threshing yard with woven bamboo winnowing baskets (mora). Hero grain tumbles gracefully in mid-air.
- **Prompt**:
  > Photorealistic macro cinema still, direct continuation of Frame 02. A single slender ivory Telangana Sona Masoori rice grain floating and tumbling along its axis in the foreground. The camera moves forward as the golden paddy field recedes into the soft background, transitioning toward an authentic rustic sunlit threshing yard with woven bamboo drying mats. Warm natural sunlight, macro shallow depth of field, authentic agricultural atmosphere. Strict single grain identity. No CGI, no cartoon, no plastic, no artificial glow, no text, no watermarks.

#### Frame 04 — Entering the Processing Environment
- **Status**: PIPELINE READY (Pending Quota Reset / Batch API)
- **Composition**: Threshold of an open-air Telangana artisanal rice shed. Warm volumetric sunbeams cut through weathered teakwood beams and terracotta roof tiles onto jute sacks and woven cane baskets.
- **Prompt**:
  > Photorealistic macro cinema still, direct continuation of Frame 03. A single slender ivory Telangana Sona Masoori rice grain floating and naturally tumbling in the center, catching a beam of natural sunlight. The camera pushes into a traditional rustic open-air agricultural shed with weathered timber beams, woven cane baskets of freshly harvested rice, and sunbeams cutting through the ambient air. Warm natural light, macro shallow depth of field. Strict single grain identity. No CGI, no cartoon, no plastic, no artificial glow, no text, no watermarks.

#### Frame 05 — Approaching the Milling Mechanism
- **Status**: PIPELINE READY (Pending Quota Reset / Batch API)
- **Composition**: Camera approaches an authentic hand-carved stone chakki / millstone and heavy timber frame. Fine organic rice dust catches the warm side-light.
- **Prompt**:
  > Photorealistic macro cinema still, direct continuation of Frame 04. A single slender ivory Telangana Sona Masoori rice grain floating and tumbling in three dimensions in the foreground. In the midground, an authentic traditional hand-carved stone and dark teakwood grain milling mechanism (chakki/roller) comes into soft focus, with warm natural light glinting on wooden surfaces and fine grain dust in the air. Warm natural light, macro shallow depth of field. Strict single grain identity. No CGI, no cartoon, no plastic, no artificial glow, no text, no watermarks.

#### Frame 06 — Inside the Processing Craft
- **Status**: GENERATED COMPOSITE & PIPELINE READY (`public/cinematic/frame-06-stone-mill-craft.jpg`)
- **Composition**: Close-up of the traditional stone chakki gently rolling, a cascade of golden and polished grains streaming into a seasoned wooden collection bowl.
- **Prompt**:
  > Photorealistic macro cinema still. A traditional hand-operated stone chakki and seasoned wooden mortar milling unpolished paddy into pristine aged grains. Cascading rice grains pouring with natural motion blur into an antique timber trough. Warm earthy tones, volumetric light, authentic rural Indian craft, shallow depth of field.

#### Frame 07 — Preparing for the Next Stage
- **Status**: PIPELINE READY (Pending Quota Reset / Batch API)
- **Composition**: Macro view of polished aged grains flowing along a wooden chute, hero grain in sharp foreground focus.
- **Prompt**:
  > Photorealistic macro cinema still, direct continuation of Frame 06. A single slender ivory Telangana Sona Masoori rice grain in sharp macro focus in the foreground, approaching the entrance of a traditional wooden chute. Grains of golden rice flow gently in the midground background with natural cinematic motion blur under warm, soft lighting. No CGI, no plastic, no artificial glow.

#### Frame 08 — The Culinary Destination
- **Status**: GENERATED COMPOSITE & PIPELINE READY (`public/cinematic/frame-08-culinary-table.jpg`)
- **Composition**: Steaming, aromatic mound of fluffy, long-grain aged rice served in a heritage hammered brass bowl (katori/urli) in warm ambient light.
- **Prompt**:
  > Photorealistic macro cinema still. A steaming, fragrant mound of perfectly cooked, fluffy, separate grains of aged Sona Masoori rice presented in an authentic antique brass bowl. Delicate tendrils of steam rising gracefully against a warm, intimate dark earthy background. Editorial food cinematography, Michelin-star heritage dining aesthetic.

---

### 4. Continuous GSAP Engine Implementation
The frontend stitches these photographic assets using:
1. Multi-layer depth parallax (Background Environment, Midground Processing Elements, Foreground Atmosphere Particles).
2. Continuous camera scale & translation interpolation (`scale(1.0 -> 1.18)` push-through).
3. Persistent 3D/Canvas Hero Grain that never disappears, maintaining unbroken organic rotation across all frame transitions.
4. Seamless dissolve into the warm ivory storefront (`#fcfbf7`) at scroll completion.

