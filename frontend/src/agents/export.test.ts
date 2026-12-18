/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import { AUTHORED_FACTORY, draftToSource, EMPTY_DRAFT } from './authoring';
import { exportAgent, getExportId, toYaml } from './export';

describe('toYaml', () => {
  it('writes nested maps and lists', () => {
    const yaml = toYaml({
      name: 'A',
      count: 2,
      on: true,
      none: null,
      empty: [],
      blank: {},
      list: ['x', { title: 'T', nested: { deep: 1 } }],
      'needs quotes': 'yes: "really"',
    });
    expect(yaml).toBe(`name: "A"
count: 2
on: true
none: null
empty: []
blank: {}
list:
  - "x"
  - title: "T"
    nested:
      deep: 1
"needs quotes": "yes: \\"really\\""
`);
  });

  it('keeps multi-line text on one line', () => {
    expect(toYaml({ text: 'a\nb' })).toBe('text: "a\\nb"\n');
  });
});

describe('getExportId', () => {
  it('drops the prefix of agents added in the UI', () => {
    expect(getExportId('custom-sales-helper')).toBe('sales-helper');
    expect(getExportId('my-agent')).toBe('my-agent');
    expect(getExportId('custom-')).toBe('custom-');
  });
});

describe('exportAgent', () => {
  const source = draftToSource({
    ...EMPTY_DRAFT,
    name: 'Helper',
    instructions: 'Say {{ hi }}',
  });
  const agent = { id: 'custom-helper', source };

  it('writes the agent for the config file', () => {
    // The backend test `test_an_exported_agent_loads_from_the_config_file`
    // loads these same instructions and gets "Say {{ hi }}" back.
    expect(exportAgent(agent, 'file')).toBe(`agents:
  static:
    helper:
      cls_or_fn: "${AUTHORED_FACTORY}"
      params:
        name: "Helper"
        model: "${EMPTY_DRAFT.model}"
        instructions: "Say {{ '{{' }} '{{ '{{' }}' }} '{{ '{{' }} '{{ '{{' }}' }}' }} hi }}"
        authored: false
`);
  });

  it('nests the agent under config.inline for Helm and escapes for it', () => {
    const yaml = exportAgent(
      { id: 'custom-helper', source: draftToSource(EMPTY_DRAFT) },
      'helm',
    );
    expect(yaml.startsWith('config:\n  inline:\n    agents:\n')).toBe(true);

    const escaped = exportAgent(agent, 'helm');
    expect(escaped).toContain(`"Say {{ \\"{{\\" }} '{{ \\"{{\\" }}' }}`);
    // Every opening marker left belongs to a Helm escape.
    expect(escaped.replaceAll('{{ \\"{{\\" }}', '')).not.toContain('{{');
  });

  it('does not mark another kind of agent', () => {
    const yaml = exportAgent(
      { id: 'echo', source: { cls_or_fn: 'ravnar.agents.DefaultAgent' } },
      'file',
    );
    expect(yaml).toBe(`agents:
  static:
    echo:
      cls_or_fn: "ravnar.agents.DefaultAgent"
`);
  });
});
