/**
 * What is in the Toolbox, in the order, the words and the colours of the design, and Breathing after them. Each of them can
 * be put away in the settings. Safe Corner is no tool: it has a tab of its own and is always there.
 */
export const TOOLS = [
  { id: 'music', name: 'Music', sub: 'Feeling down?', tile: 'lavender' },
  { id: 'focus', name: 'Focus timer', sub: '25 min, then rest', tile: 'pink' },
  { id: 'buddy', name: 'Body double', sub: 'Study together', tile: 'mint' },
  { id: 'pick', name: 'Pick for me', sub: 'Stuck choosing?', tile: 'yellow' },
  { id: 'dump', name: 'Brain dump', sub: 'Park a thought', tile: 'blue' },
  { id: 'habits', name: 'Habits', sub: 'No streak guilt', tile: 'paper' },
  { id: 'welcome', name: 'Welcome back', sub: 'Restart gently', tile: 'pink' },
  { id: 'tiny', name: 'Make it tiny', sub: 'A 2-minute start', tile: 'lavender' },
  { id: 'breathe', name: 'Breathing', sub: 'Slow down a bit', tile: 'blue' },
] as const

export type ToolId = (typeof TOOLS)[number]['id']
export const TOOL_IDS: readonly ToolId[] = TOOLS.map((t) => t.id)
