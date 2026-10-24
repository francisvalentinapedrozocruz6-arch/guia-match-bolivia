<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Data access goes through the browser client with RLS; booking status transitions and protected guide columns are enforced by DB triggers, so never rely on UI checks alone.
- Guide photos live in a private storage bucket and are shown via signed URLs (`Photo` component); public workspace policy blocks public buckets.
