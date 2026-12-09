# One Big Skill

**Check a dependency before adopting it, or get the next check when a local MCP tool stops working.** One Big Skill gives coding and research agents a structured, source-backed result without writing to the repository or changing local configuration.

**中文简介：** 查公开 GitHub 仓库的正式版本和默认分支许可证，查内置只读能力，或定位本地 MCP 的下一步检查。

| When you'd use it | What you get |
| --- | --- |
| Evaluating or upgrading an open-source dependency | Latest stable release, default-branch SPDX license ID, GitHub source links, and check time |
| A local MCP process started but did not initialize | A suggested next check and protocol source, not an automatic fix |
| Deciding whether the skill fits the task | Two built-in capability cards, not a global skill search |

Skill listing: [One Big Skill on Skills.sh](https://www.skills.sh/half-programmer/one-big-skill/one-big-skill).

## Install

Use an approved shell with Node.js 24 or newer. The Skill has no runtime package dependencies. GitHub access is needed for repository evidence. The lookup and diagnostic actions are local.

~~~sh
npx skills add half-programmer/one-big-skill --skill one-big-skill
~~~

Run the following commands from the installed directory that contains SKILL.md. An unpacked Skill folder works in any shell that supports Node.

~~~sh
node scripts/one-big-skill.mjs repo Panniantong/Agent-Reach
node scripts/one-big-skill.mjs find all
node scripts/one-big-skill.mjs diagnose '{"launch":"started","initialize":"rejected"}'
~~~

## Results

- Repo returns independently sourced evidence for a latest published release and the current default-branch license. The lookup runs two unauthenticated read requests with one deadline and returns verified, partial or unavailable. Partial or unavailable runs exit 2 and still write structured JSON. Invalid input exits 1.
- Find searches the bundled keys repo-evidence and mcp-diagnostics. It can also list all available cards.
- Diagnose takes only declared observations. Allowed keys and values are listed below. It suggests what to check and provides a protocol reference. Confirm actual recovery in the original authorized host.

| Field | Accepted values |
| --- | --- |
| launch | command_missing, started, unknown |
| initialize | ok, timeout, rejected, not_run |
| list | ok, timeout, not_run |
| tool | present, absent, unknown |

Only supply later observations after the previous stage succeeded. For example, initialize ok requires launch started. Use one JSON argument and quote it as needed for your shell.

The Skill works without an account of its own. Enter only a literal owner/repo already known to be public, as a single argument. Keep tokens, private repository names, paths and raw logs out of inputs. Source data comes from GitHub or the bundled catalog. Runtime output goes to stdout and the Skill stores no requests.

License [MIT-0](LICENSE) · Version 1.0.0
