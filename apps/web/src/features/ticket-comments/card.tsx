import type { Comment } from "./api";
export function CommentCard(props: { comment: Comment }) {
  const initials = () =>
    props.comment.author.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("");
  return (
    <li class="comment-card">
      <span class="comment-avatar" aria-hidden="true">
        {initials()}
      </span>
      <div>
        <header>
          <strong>{props.comment.author.name}</strong>
          <time dateTime={props.comment.createdAt}>
            {new Intl.DateTimeFormat("en-GB", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Jakarta",
            }).format(new Date(props.comment.createdAt))}
          </time>
        </header>
        <p>{props.comment.body}</p>
      </div>
    </li>
  );
}
