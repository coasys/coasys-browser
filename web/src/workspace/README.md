The zoom plane: places inside places, one transform, the level you are in filling the window.
Start at plane.ts. levels.ts says which level is where and what can be done there. world.ts mounts a place.
mount.ts and preview.ts live here. A feature. It may not import calls or people.
Left as they are: mount.ts imports levels and scenario, and preview.ts imports memory and the panel.
levels.ts holds the parts (news, pins, visit, placing, views) and asks them.
