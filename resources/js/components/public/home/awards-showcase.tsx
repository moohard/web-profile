import { Trophy, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

export type AwardItem = {
    id: number | string;
    title: string;
    description?: string | null;
    image_path?: string | null;
    year?: number | null;
    link?: string | null;
};

export interface AwardsShowcaseProps {
    awards?: AwardItem[];
    className?: string;
}

export function AwardsShowcase({
    awards = [],
    className,
}: AwardsShowcaseProps) {
    if (!awards || awards.length === 0) {
        return (
            <div className={className}>
                <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada data penghargaan.
                </p>
            </div>
        );
    }

    return (
        <div className={className}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {awards.map((award) => {
                    const isExternalLink = award.link?.startsWith('http');

                    return (
                        <Card
                            key={award.id}
                            className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
                        >
                            {award.image_path ? (
                                <div className="relative aspect-video w-full overflow-hidden bg-muted">
                                    <img
                                        src={award.image_path}
                                        alt={award.title}
                                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                                    />
                                </div>
                            ) : (
                                <div className="flex aspect-video w-full items-center justify-center bg-muted/50 text-muted-foreground">
                                    <Trophy className="size-12 opacity-40" />
                                </div>
                            )}

                            <CardHeader className="flex-1 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <CardTitle className="line-clamp-2 text-lg leading-snug font-bold">
                                        {award.title}
                                    </CardTitle>
                                    {award.year && (
                                        <Badge
                                            variant="secondary"
                                            className="shrink-0"
                                        >
                                            {award.year}
                                        </Badge>
                                    )}
                                </div>
                                {award.description && (
                                    <CardDescription className="line-clamp-3 text-sm text-muted-foreground">
                                        {award.description}
                                    </CardDescription>
                                )}
                            </CardHeader>

                            {award.link && (
                                <CardFooter className="pt-0">
                                    <a
                                        href={award.link}
                                        target={
                                            isExternalLink
                                                ? '_blank'
                                                : undefined
                                        }
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                                    >
                                        <span>Lihat Detail</span>
                                        <ExternalLink className="size-3.5" />
                                    </a>
                                </CardFooter>
                            )}
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
