/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/

// Other agents can have a tool with the same name as these, so a label must not
// promise more than the name does, such as that a query is read-only.

/**
 * What the demo agents' tools and the tools of the model provider can do,
 * for the tools menu.
 *
 * Browser tools are not here, since they define their own menu label.
 */
const ABILITIES: ReadonlyMap<string, string> = new Map([
  ['get_database_schema', 'Read table structure'],
  ['execute_query', 'Run queries'],
  ['create_chart', 'Draw charts'],
  ['create_map', 'Draw maps'],
  ['web_search', 'Search the web'],
  ['image_generation', 'Create images'],
]);

/**
 * What one call of a tool does, for the steps.
 *
 * Each must read well whether the call is running, done, or failed.
 */
const STEP_LABELS: ReadonlyMap<string, string> = new Map([
  ['get_database_schema', 'Read the database schema'],
  ['execute_query', 'Query the database'],
  ['create_chart', 'Draw a chart'],
  ['create_map', 'Draw a map'],
  ['get_current_location', 'Get your location'],
  ['request_user_approval', 'Ask for your approval'],
]);

/**
 * Get the label for what a tool can do.
 */
export function getToolAbility(name: string): string {
  return ABILITIES.get(name) ?? humanizeToolName(name);
}

/**
 * Get the label for one call of a tool.
 */
export function getToolStepLabel(name: string): string {
  return STEP_LABELS.get(name) ?? humanizeToolName(name);
}

/**
 * Turn a tool name such as `list_open_issues` into a sentence.
 */
export function humanizeToolName(name: string): string {
  const words = name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .split(/[\s_.-]+/)
    .filter(Boolean)
    // Keep acronyms, such as the SQL in `runSQL`.
    .map((word) => (/^[A-Z\d]{2,}$/.test(word) ? word : word.toLowerCase()));
  const sentence = words.join(' ');
  return sentence ? sentence[0].toUpperCase() + sentence.slice(1) : name;
}
