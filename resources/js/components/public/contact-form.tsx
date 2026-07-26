import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { SpamGuardErrors } from '@/components/public/spam-guard-errors';
import { SpamGuardFields } from '@/components/public/spam-guard-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/contact';

type ContactFormData = {
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
    website: string;
    form_started_at: number;
    turnstile_token: string;
};

export default function ContactForm() {
    const form = useForm<ContactFormData>({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: '',
        website: '',
        form_started_at: 0,
        turnstile_token: '',
    });

    function submit() {
        form.post(store.url(), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
            className="space-y-5"
            noValidate
        >
            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="contact-name">Nama</Label>
                    <Input
                        id="contact-name"
                        data-testid="contact-form-name"
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        autoComplete="name"
                        required
                    />
                    <InputError message={form.errors.name} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="contact-email">Email</Label>
                    <Input
                        id="contact-email"
                        data-testid="contact-form-email"
                        type="email"
                        value={form.data.email}
                        onChange={(event) =>
                            form.setData('email', event.target.value)
                        }
                        autoComplete="email"
                        required
                    />
                    <InputError message={form.errors.email} />
                </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="contact-phone">Telepon (opsional)</Label>
                    <Input
                        id="contact-phone"
                        type="tel"
                        value={form.data.phone}
                        onChange={(event) =>
                            form.setData('phone', event.target.value)
                        }
                        autoComplete="tel"
                    />
                    <InputError message={form.errors.phone} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="contact-subject">Subjek (opsional)</Label>
                    <Input
                        id="contact-subject"
                        value={form.data.subject}
                        onChange={(event) =>
                            form.setData('subject', event.target.value)
                        }
                    />
                    <InputError message={form.errors.subject} />
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="contact-message">Pesan</Label>
                <textarea
                    id="contact-message"
                    data-testid="contact-form-message"
                    value={form.data.message}
                    onChange={(event) =>
                        form.setData('message', event.target.value)
                    }
                    className="flex min-h-32 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    required
                />
                <InputError message={form.errors.message} />
            </div>

            <SpamGuardFields
                idPrefix="contact"
                website={form.data.website}
                onWebsiteChange={(value) => form.setData('website', value)}
                onTokenChange={(value) =>
                    form.setData('turnstile_token', value)
                }
                onStartedAt={(value) => form.setData('form_started_at', value)}
            />

            <SpamGuardErrors
                errors={form.errors as Record<string, string | undefined>}
                testId="contact-spam-guard-error"
            />

            <Button
                type="submit"
                disabled={form.processing}
                data-testid="contact-form-submit"
            >
                {form.processing ? 'Mengirim…' : 'Kirim pesan'}
            </Button>
        </form>
    );
}
