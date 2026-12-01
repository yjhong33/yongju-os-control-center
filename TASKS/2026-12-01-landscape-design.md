# Oura-inspired landscape design system

Status: Ready. Owner explicitly requests the whole visual language, including continuous scenic backgrounds, graph placement, colour, type scale, whitespace, bare header icons and translucent capsule controls. The prior font-only interpretation is superseded.

Implement in the existing app shell and Home, project overview/detail and habit-insight views. Use shared semantic tokens in both themes, selective translucent content surfaces and solid readable editing overlays. Home's actual selected challenge data drives the scene's daily-completion arc through local React context, with no extra requests or invented readiness metric. Preserve calendar-first paging, native date tiles, numerical forecast semantics, item deletion/back flow, source calendar colours and reduced motion. Create a locally generated photographic mountain background without depending on remote imagery.

Acceptance: landscape and graph read as one scene; no rounded sheet seam below Home; header icons are bare with 44px targets; metrics have a lighter consistent scale; pills and charts share semantic muted mint/blue/lavender accents; empty, dense, long-name, Light/Dark and English states work at 360/390/430/1440. Run TypeScript, documentation validation, build, relevant data/design tests and required browser audits. Update the user's stored design rules to reflect this newer direction. Deliver comparison screenshots and deploy to the previously authorized private Worker only after validation.

No data migration, added permissions, AI API, external messages or new resource/cost.
