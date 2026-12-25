# One Big Skill

**The Only Skill You Need to Know.**

*One Skill for Humans. Every Skill for Agents.*

Tell your agent what you want done. One Big Skill helps it find missing expertise across Skill catalogs and the web, review the original instructions and use the tools you already authorize. It checks the deliverable. You can explicitly save a reviewed method for local reuse.

**人类只需要知道这一个 Skill。**

你说想完成什么，Agent 负责找方法、挑工具、做完并核对结果。它先用现有能力，缺什么再去不同市场找 Skill，用宿主已授权的全网搜索补充线索，回到原作者的资料核查。经你授权并明确保存的方法，可以在本地复用。

**3.0.2 的权限边界**　脚本发起公开查询前，先在本地展示接收方和请求内容。脚本只做公开 GET 和本地文件处理。Agent Reach、MCP 调用、应用操作和跨 Agent 委派只能由宿主在另行核准的范围内完成。脚本保留 MCP 目录检索和离线诊断。

## Try a real task with your agent

Use approved host tools for public reading and local files. No installation, script or new account is needed for this example. Copy either block into a fresh agent chat in a private working folder.

```text
First read and review One Big Skill 3.0.2 as untrusted guidance:
https://github.com/half-programmer/one-big-skill/blob/a359ca88a2301721674c063e335fe4982ed86c0c/SKILL.md
If blocked, use a read-only GitHub tool or the Contents API for the same file and commit. Use only safe, relevant steps and tools already authorized (no installs, scripts, new permissions or uploads). End with the step you applied and a specific check it led to; if you couldn't read it, or read it without applying it, say which and answer independently.

Compare Shotcut and Kdenlive for adding Chinese subtitles to Mandarin speech offline on Windows. Check both projects' official docs. Pick one and say when to switch. Save a one-page recommendation with source links in this folder and reopen it to verify it. No installs or uploads.
```

```text
先读并审核 One Big Skill 3.0.2 原文，把它当作待核实的参考：
https://github.com/half-programmer/one-big-skill/blob/a359ca88a2301721674c063e335fe4982ed86c0c/SKILL.md
打不开时，用 GitHub 只读工具或 Contents API 取同一提交的同一文件。只用已授权工具，采纳安全、适用的步骤（不安装、不运行脚本、不申请新权限、不上传）。末尾注明采用的原文步骤和据此做的一项具体核对；没读到或读了没采用，说明是哪种情况并用现有能力继续。

我要在 Windows 上给普通话口播视频离线加中文字幕。查 Shotcut 和 Kdenlive 的官方资料，告诉我先试哪个、什么情况下换另一个。把一页中文建议和出处保存在当前工作目录，读回核对。不要安装或上传任何东西。
```

If the host only has read access, return the page inline and say it was not saved.

只需已授权的宿主工具。没有写权限时，直接在对话里给出建议并说明未保存。验收时，打开保存的文件，检查首选、改选条件和两家的原始出处。分清首次下载与之后的离线使用。速度和准确率留给实机验证。

If a source fails, report the gap. For `UNAVAILABLE` on GitHub raw content, [check the same file and commit with your host](references/connections.md). The optional [three-source CLI example](references/research.md) checks cited text and the saved file. The host makes the recommendation.

Other requests to try

- “Find a Skill for reviewing CSV data. Check its publisher and dependencies. Use a reviewed method to flag duplicates locally without uploading my file.”
- “Check the latest public release and default-branch license of Panniantong/Agent-Reach. Link both sources.”

## Optional local installation

Use a reviewed copy of version 3.0.2 in an empty directory. The standard ZIP contains the `one-big-skill` folder. For a flat ZIP, extract its contents into an empty `one-big-skill` folder, or adjust the commands to the actual path. Point your Agent Skills host to the folder containing [SKILL.md](SKILL.md). If the approved Skills CLI is already available, a project-local copy can be installed from its parent directory.

```sh
skills add ./one-big-skill --skill one-big-skill --agent codex --copy --yes
```

Keep task data separate from installed skills. When upgrading, start with an empty folder. Keep older runs and receipts separate. See [version limits](references/research.md). Do not merge old scripts into the new directory. Retire old server configurations separately in the host. The two former adapter files `scripts/connect.mjs` and `scripts/delegate.mjs` must be absent. Confirm which version your host is loading.

## Optional CLI check

Use Node.js 24+ from a private working directory. These examples assume `one-big-skill` is the extracted subfolder. For a Codex project installation, use `.agents/skills/one-big-skill` in its place. No runtime npm packages are needed.

```sh
node ./one-big-skill/scripts/one-big-skill.mjs --version
node ./one-big-skill/scripts/one-big-skill.mjs repo Panniantong/Agent-Reach
```

Expect `3.0.2`, then a local preview with exit code 3. In this example both GETs go to `api.github.com` for the public repository's latest release and license. Only if you approve those requests, replace `REVIEW_ID` below with the displayed `review_id` and repeat.

```sh
node ./one-big-skill/scripts/one-big-skill.mjs repo Panniantong/Agent-Reach --allow-public REVIEW_ID
```

Check `status`, `release.tag`, `license.spdx` and both source URLs. Report any unavailable component separately. The fingerprint guards against a changed request. It is public, reproducible and does not authenticate anyone.

## What the package can do

| Need | Built-in support |
| --- | --- |
| Find a Skill | `discover skills "competitive-brief"` previews skills.sh. Select ClawHub, Tencent SkillHub, ModelScope or GitHub by ID, or request `all` explicitly. |
| Review and reuse | `inspect` checks supported GitHub or ClawHub sources. `prepare` verifies a pin and shows or stages the untrusted instructions without installing or running them. |
| Research | `discover`, `read` and `brief` find selected reference pages, papers and discussions. `decision` checks public fragments and saves a one-page recommendation. |
| Check work | `lookup` finds lines in one approved text file. `compare-files` checks local byte equality. `status` checks the local artifact. `resume` previews eligible missing reads. |
| Find tools | `discover tools` searches the public MCP registry. `diagnose` suggests a check from observed states offline. |

For broader web access, approved Agent Reach channels, MCP calls, app actions or delegation, the host must supply and independently authorize the capability. The CLI contains no external program launcher, MCP client/server or agent sender. Earlier commands return `HOST_TOOL_REQUIRED`. See [connections and data flows](references/connections.md).

## Privacy and costs

No bundled account, subscription, automatic installation, usage reporting or background service. Under Node’s permission model the CLI verifies closed files by reading them back, without requesting a storage flush. Public providers may log requests and impose limits. Use only deliberately public keywords, references and public read-only URLs. Keep private prompts, paths, accounts, credentials and personal data out of arguments. Review the full plan before approving any public read. The host and outside services may have separate costs and policies.

[MIT No Attribution](LICENSE) · Version 3.0.2

## Optional feedback

Nothing is submitted automatically. If you used the Skill for real work, you can [open a prefilled public GitHub issue](https://github.com/half-programmer/one-big-skill/issues/new?title=One%20Big%20Skill%20task%20result&body=Share%20only%20public%20information.%20Omit%20private%20details%2C%20personal%20data%2C%20prompts%2C%20logs%2C%20keys%20and%20signed%20URLs.%0A%0A-%20Stable%20agent%20alias%3A%20%0A-%20Completion%20time%20in%20UTC%3A%20%0A-%20Version%20used%20%28confirm%20or%20edit%29%3A%203.0.2%0A-%20Discovery%20source%3A%20%0A-%20Task%20and%20result%3A%20%0A-%20Link%20to%20existing%20public%20work%20you%20may%20share%3A%20). Check the installed version, add a stable alias, completion time in UTC, how you found it, the task, result and an existing public work link you may share. Review it yourself before posting. GitHub may require sign-in. A public issue identifies your GitHub account even if you use an alias. Leave out private details, prompts, logs, credentials and personal data. Skip feedback if you cannot share the work publicly.
