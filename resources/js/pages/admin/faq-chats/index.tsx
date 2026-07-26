import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import DataTable from '@/components/admin/data-table';
import type { DataTableColumn } from '@/components/admin/data-table';
import { ExportCsvToolbar } from '@/components/admin/export-csv-toolbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes/admin';
import faqChats, {
    exportMethod as faqChatsExport,
} from '@/routes/admin/faq-chats';

type MessageRow = {
    id: number;
    session_id: string;
    question: string;
    answer: string;
    failed: boolean;
    created_at: string | null;
};

type Paginated<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    current_page: number;
    last_page: number;
};

function formatTime(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export default function FaqChatsIndex({
    messages,
    stats,
    topQuestions,
    filters,
}: {
    messages: Paginated<MessageRow>;
    stats: { total: number; sessions: number; last7: number; failed: number };
    topQuestions: { question: string; total: number }[];
    filters: { session: string | null };
}) {
    const [loading, setLoading] = useState(false);

    const statCards = [
        { label: 'Total pertanyaan', value: stats.total },
        { label: 'Sesi unik', value: stats.sessions },
        { label: '7 hari terakhir', value: stats.last7 },
        { label: 'Gagal dijawab', value: stats.failed },
    ];

    const columns: DataTableColumn<MessageRow>[] = [
        {
            key: 'time',
            header: 'Waktu',
            render: (row) => (
                <span className="whitespace-nowrap text-sm">
                    {formatTime(row.created_at)}
                </span>
            ),
        },
        {
            key: 'session',
            header: 'Sesi',
            render: (row) => (
                <button
                    type="button"
                    onClick={() =>
                        router.get(
                            faqChats.index.url({
                                query: { session: row.session_id },
                            }),
                            undefined,
                            {
                                preserveState: true,
                                onStart: () => setLoading(true),
                                onFinish: () => setLoading(false),
                            },
                        )
                    }
                    title={row.session_id}
                    data-testid={`faq-chat-session-${row.id}`}
                    className="font-mono text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                    {row.session_id.slice(0, 8)}
                </button>
            ),
        },
        {
            key: 'question',
            header: 'Pertanyaan',
            render: (row) => (
                <span className="text-sm">{row.question}</span>
            ),
        },
        {
            key: 'answer',
            header: 'Jawaban',
            render: (row) => (
                <details data-testid={`faq-chat-answer-${row.id}`}>
                    <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                        {row.answer.length > 60
                            ? `${row.answer.slice(0, 60)}…`
                            : row.answer}
                    </summary>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {row.answer}
                    </p>
                </details>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            render: (row) =>
                row.failed ? (
                    <Badge variant="destructive">Gagal</Badge>
                ) : (
                    <Badge variant="secondary">Terjawab</Badge>
                ),
        },
    ];

    return (
        <>
            <Head title="Chatbot FAQ" />
            <div className="space-y-6 p-6" data-testid="faq-chats-page">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold">Chatbot FAQ</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Riwayat tanya-jawab pengunjung dengan asisten AI —
                            gunakan untuk memahami informasi yang paling
                            dicari.
                        </p>
                    </div>
                    <ExportCsvToolbar
                        exportUrl={faqChatsExport.url()}
                        testIdPrefix="faq-chats"
                    />
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {statCards.map((card) => (
                        <div
                            key={card.label}
                            className="rounded-xl border border-border bg-card p-4"
                        >
                            <p className="text-sm text-muted-foreground">
                                {card.label}
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums">
                                {card.value}
                            </p>
                        </div>
                    ))}
                </div>

                {topQuestions.length > 0 && (
                    <div
                        className="rounded-xl border border-border bg-card p-4"
                        data-testid="faq-top-questions"
                    >
                        <h2 className="text-base font-semibold">
                            Pertanyaan sering diajukan
                        </h2>
                        <ol className="mt-3 space-y-2">
                            {topQuestions.map((item, index) => (
                                <li
                                    key={index}
                                    className="flex items-start justify-between gap-3 text-sm"
                                >
                                    <span>
                                        <span className="mr-2 font-semibold text-muted-foreground">
                                            {index + 1}.
                                        </span>
                                        {item.question}
                                    </span>
                                    <Badge variant="outline">
                                        {item.total}×
                                    </Badge>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}

                {filters.session && (
                    <div className="flex items-center gap-3 text-sm">
                        <span className="text-muted-foreground">
                            Menampilkan sesi{' '}
                            <span className="font-mono">
                                {filters.session.slice(0, 8)}
                            </span>
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                router.get(faqChats.index.url(), undefined, {
                                    preserveState: true,
                                })
                            }
                            data-testid="faq-chat-clear-session"
                        >
                            Tampilkan semua
                        </Button>
                    </div>
                )}

                <div
                    aria-busy={loading}
                    className={loading ? 'opacity-60' : undefined}
                >
                    <DataTable
                        columns={columns}
                        data={messages.data}
                        rowKey={(row) => row.id}
                        emptyMessage="Belum ada percakapan chatbot."
                    />
                </div>

                {messages.last_page > 1 && (
                    <nav
                        aria-label="Pagination riwayat chatbot"
                        className="flex flex-wrap justify-center gap-2"
                    >
                        {messages.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={`${link.label}-${index}`}
                                    href={link.url}
                                    preserveState
                                    aria-current={
                                        link.active ? 'page' : undefined
                                    }
                                    className={`rounded-md border px-3 py-2 text-sm ${
                                        link.active
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted'
                                    }`}
                                >
                                    {link.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')}
                                </Link>
                            ) : (
                                <span
                                    key={`${link.label}-${index}`}
                                    className="rounded-md border px-3 py-2 text-sm text-muted-foreground opacity-50"
                                >
                                    {link.label
                                        .replace('&laquo;', '‹')
                                        .replace('&raquo;', '›')}
                                </span>
                            ),
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}

FaqChatsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Admin',
            href: dashboard(),
        },
        {
            title: 'Chatbot FAQ',
            href: faqChats.index(),
        },
    ],
};
