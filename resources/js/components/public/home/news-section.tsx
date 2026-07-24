import {
    ArrowRight,
    Calendar,
    FileText,
    Megaphone,
    Newspaper,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

export type PostItem = {
    id: number | string;
    title: string;
    url: string;
    excerpt?: string | null;
    published_at?: string | null;
    featured?: boolean | null;
};

export interface NewsSectionProps {
    latestPosts?: PostItem[];
    announcements?: PostItem[];
    panggilanSidang?: PostItem[];
    className?: string;
}

/**
 * Format tanggal menggunakan Intl.DateTimeFormat 'id-ID' dengan dateStyle: 'long'.
 */
function formatDate(dateString?: string | null): string | null {
    if (!dateString) {
        return null;
    }

    try {
        const date = new Date(dateString);

        if (isNaN(date.getTime())) {
            return null;
        }

        return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(
            date,
        );
    } catch {
        return null;
    }
}

/**
 * Komponen pembantu untuk merender daftar kartu berita/pengumuman.
 */
function PostList({ items }: { items?: PostItem[] }) {
    if (!items || items.length === 0) {
        return (
            <div className="rounded-xl border border-dashed bg-card/50 py-12 text-center">
                <p className="text-sm text-muted-foreground">
                    Belum ada data untuk tab ini.
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((post) => {
                const formattedDate = formatDate(post.published_at);
                const isExternal = post.url.startsWith('http');

                return (
                    <Card
                        key={post.id}
                        className="flex flex-col justify-between transition-all duration-300 hover:border-primary/30 hover:shadow-md"
                    >
                        <CardHeader className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                {formattedDate && (
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Calendar className="size-3.5 shrink-0" />
                                        <span>{formattedDate}</span>
                                    </div>
                                )}
                                {post.featured && (
                                    <Badge
                                        variant="default"
                                        className="bg-[var(--color-accent-gold)] font-medium text-black hover:bg-[var(--color-accent-gold)]/90"
                                    >
                                        Unggulan
                                    </Badge>
                                )}
                            </div>

                            <CardTitle className="text-base leading-snug font-bold hover:text-primary">
                                <a
                                    href={post.url}
                                    target={isExternal ? '_blank' : undefined}
                                    rel={
                                        isExternal
                                            ? 'noopener noreferrer'
                                            : undefined
                                    }
                                    className="line-clamp-2 rounded-sm hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                    {post.title}
                                </a>
                            </CardTitle>

                            {post.excerpt && (
                                <CardDescription className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                                    {post.excerpt}
                                </CardDescription>
                            )}
                        </CardHeader>

                        <CardContent className="pt-0">
                            <a
                                href={post.url}
                                target={isExternal ? '_blank' : undefined}
                                rel={
                                    isExternal
                                        ? 'noopener noreferrer'
                                        : undefined
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary/80"
                            >
                                <span>Baca Selengkapnya</span>
                                <ArrowRight className="size-3.5" />
                            </a>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}

export function NewsSection({
    latestPosts = [],
    announcements = [],
    panggilanSidang = [],
    className,
}: NewsSectionProps) {
    return (
        <section className={cn('bg-muted/30 py-12 md:py-16', className)}>
            <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                            Informasi & Berita Terkini
                        </h2>
                        <p className="mt-2 text-sm text-muted-foreground md:text-base">
                            Dapatkan kabar terbaru, pengumuman resmi, dan
                            panggilan sidang Pengadilan Agama Penajam.
                        </p>
                    </div>
                </div>

                <Tabs defaultValue="berita" className="w-full space-y-6">
                    <TabsList className="mx-auto grid w-full max-w-md grid-cols-3 md:mx-0">
                        <TabsTrigger
                            value="berita"
                            className="flex items-center gap-2"
                        >
                            <Newspaper className="hidden size-4 sm:inline" />
                            <span>Berita</span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="pengumuman"
                            className="flex items-center gap-2"
                        >
                            <Megaphone className="hidden size-4 sm:inline" />
                            <span>Pengumuman</span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="panggilan-sidang"
                            className="flex items-center gap-2"
                        >
                            <FileText className="hidden size-4 sm:inline" />
                            <span>Panggilan Sidang</span>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="berita" className="mt-6">
                        <PostList items={latestPosts} />
                    </TabsContent>

                    <TabsContent value="pengumuman" className="mt-6">
                        <PostList items={announcements} />
                    </TabsContent>

                    <TabsContent value="panggilan-sidang" className="mt-6">
                        <PostList items={panggilanSidang} />
                    </TabsContent>
                </Tabs>
            </div>
        </section>
    );
}

export default NewsSection;
