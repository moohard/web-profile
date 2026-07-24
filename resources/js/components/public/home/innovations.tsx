import type { LucideIcon } from 'lucide-react';
import { Sparkles, ExternalLink } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type InnovationItem = {
    id: number | string;
    title: string;
    icon: string;
    link?: string | null;
};

export interface InnovationsProps {
    innovations?: InnovationItem[];
    className?: string;
}

function getIconComponent(iconName: string): LucideIcon {
    if (!iconName) {
        return Sparkles;
    }

    // Coba pencocokan persis (contoh: 'Sparkles')
    const exact = (LucideIcons as Record<string, unknown>)[iconName];

    if (
        typeof exact === 'function' ||
        (typeof exact === 'object' && exact !== null)
    ) {
        return exact as LucideIcon;
    }

    // Coba konversi kebab-case / snake_case ke PascalCase (contoh: 'file-text' -> 'FileText')
    const pascal = iconName
        .replace(/[-_]([a-z])/g, (_, char) => char.toUpperCase())
        .replace(/^[a-z]/, (char) => char.toUpperCase());

    const pascalMatch = (LucideIcons as Record<string, unknown>)[pascal];

    if (
        typeof pascalMatch === 'function' ||
        (typeof pascalMatch === 'object' && pascalMatch !== null)
    ) {
        return pascalMatch as LucideIcon;
    }

    return Sparkles;
}

export function Innovations({ innovations = [], className }: InnovationsProps) {
    if (!innovations || innovations.length === 0) {
        return (
            <div className={className}>
                <p className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada data inovasi.
                </p>
            </div>
        );
    }

    return (
        <div className={className}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {innovations.map((item) => {
                    const IconComp = getIconComponent(item.icon);
                    const isExternalLink = item.link?.startsWith('http');

                    const cardContent = (
                        <Card className="flex h-full flex-col transition-all duration-200 hover:border-primary/50 hover:shadow-md">
                            <CardHeader className="flex-1 space-y-3">
                                <div className="flex size-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <IconComp className="size-6" />
                                </div>
                                <CardTitle className="text-lg leading-snug font-bold">
                                    {item.title}
                                </CardTitle>
                            </CardHeader>
                            {item.link && (
                                <CardContent className="pt-0">
                                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                                        <span>Buka Inovasi</span>
                                        <ExternalLink className="size-3.5" />
                                    </span>
                                </CardContent>
                            )}
                        </Card>
                    );

                    if (item.link) {
                        return (
                            <a
                                key={item.id}
                                href={item.link}
                                target={isExternalLink ? '_blank' : undefined}
                                rel="noopener noreferrer"
                                className="block rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                                {cardContent}
                            </a>
                        );
                    }

                    return <div key={item.id}>{cardContent}</div>;
                })}
            </div>
        </div>
    );
}
