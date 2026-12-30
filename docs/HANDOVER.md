# Handover

For whoever continues, person or agent. [PROGRESS.md](PROGRESS.md) says who works on what.

1. Run `git fetch --prune`, then read PROGRESS.md on `origin/master` and the open pull requests.
2. Take a task without an owner and add your row. To take over someone's task, ask first, or write the previous owner, the last commit and the next step in its row.
3. Branch from `origin/master`. Leave files that another row claims.
4. Before a pull request, run what [testing.md](testing.md) asks for. Another agent reviews it. Delete the branch after the merge.

Hand over by pushing your branch and writing the next step in your row. Work that exists only on your computer is lost to the others.

Generated folders (`dist`, `.vinext`, `.wrangler`) and the scratch folder `work` do not belong in commits. Check `git status` before `git add`.
