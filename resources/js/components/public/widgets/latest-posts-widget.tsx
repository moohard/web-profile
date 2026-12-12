import { WidgetShell } from './widget-shell';

type LatestPost = {
    title: string;
    url: string;
    published_at: string | null;
};

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
        new Date(value),
    );
}

export function LatestPostsWidget({
    title,
    posts,
}: {
    title?: string | null;
    posts: LatestPost[];
}) {
    if (posts.length === 0) {
        return null;
    }

    return (
        <WidgetShell title={title} testId="widget-latest-posts">
            <ul className="space-y-3">
                {posts.map((post) => (
                    <li key={post.url}>
                        <a
                            href={post.url}
                            className="block text-sm leading-snug font-medium transition-colors hover:text-[var(--color-accent-gold)]"
                        >
                            {post.title}
                        </a>
                        {formatDate(post.published_at) && (
                            <span className="text-xs opacity-70">
                                {formatDate(post.published_at)}
                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </WidgetShell>
    );
}
