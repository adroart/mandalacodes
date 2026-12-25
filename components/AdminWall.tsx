import React, { useEffect, useState } from 'react';
import { useAccount } from '../lib/account/useAccount';
import AdminLayout from './AdminLayout';
import { FULL_ARCHIVE } from '../data/mockData';
import type { VisitorIntention } from '../utils/visitorIntentions';

/**
 * /admin/wall: the one job left for an admin on this site.
 *
 * Words visitors leave on a piece's wall are public the moment they are sent.
 * Here Adrian can hide abusive ones, and show them again. Nothing is deleted
 * (functions/api/wall/admin.ts). Keepers, pieces and sales are tended on the
 * art site.
 */

const titleById = new Map(FULL_ARCHIVE.map((a) => [a.id, a.title]));

const formatDate = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

const WallWords: React.FC = () => {
    const { fetchAuthed } = useAccount();
    const [items, setItems] = useState<VisitorIntention[]>([]);
    const [next, setNext] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [failedId, setFailedId] = useState<string | null>(null);

    /** The newest words, or with `after`, the ones before those already shown. */
    const load = async (after?: string) => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const res = await fetchAuthed(`/api/wall/admin${after ? `?after=${encodeURIComponent(after)}` : ''}`);
            const data = await res.json();
            if (!res.ok || !data?.ok) throw new Error('wall unavailable');
            setItems((prev) => (after ? [...prev, ...data.intentions] : data.intentions));
            setNext(data.next ?? null);
        } catch {
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const setHidden = async (id: string, hidden: boolean) => {
        setBusyId(id);
        setFailedId(null);
        try {
            const res = await fetchAuthed('/api/wall/admin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, hidden }),
            });
            const data = await res.json();
            if (!res.ok || !data?.ok) throw new Error('not changed');
            setItems((prev) => prev.map((i) => (i.id === id ? { ...i, hidden } : i)));
        } catch {
            setFailedId(id);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div>
            {items.map((i) => (
                <article key={i.id} className={`bg-card border p-5 mb-4 ${i.hidden ? 'border-line-faint' : 'border-line'}`}>
                    <p className={`font-reading text-body whitespace-pre-line break-words ${i.hidden ? 'text-ink-faint' : 'text-ink'}`}>
                        {i.text}
                    </p>
                    <p className="font-reading text-caption text-ink-muted mt-2 break-words">
                        {[i.name, titleById.get(i.pieceId) ?? i.pieceId, formatDate(i.createdAt)].filter(Boolean).join(' · ')}
                    </p>
                    {(i.instagram || i.email) && (
                        <p className="font-reading text-caption mt-1 flex flex-wrap gap-x-4 break-all">
                            {i.instagram && (
                                <a href={`https://instagram.com/${encodeURIComponent(i.instagram)}`} target="_blank" rel="noopener noreferrer" className="text-link underline">
                                    @{i.instagram}
                                </a>
                            )}
                            {i.email && <a href={`mailto:${i.email}`} className="text-link underline">{i.email}</a>}
                        </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-4">
                        <button
                            type="button"
                            onClick={() => setHidden(i.id, !i.hidden)}
                            disabled={busyId === i.id}
                            className="btn btn-quiet btn-sm"
                        >
                            {i.hidden ? 'Show again' : 'Hide'}
                        </button>
                        {i.hidden && <span className="font-reading text-caption text-ink-muted">Hidden from the wall</span>}
                        {failedId === i.id && (
                            <span role="alert" className="font-reading text-caption text-ink">That did not change. Please try again.</span>
                        )}
                    </div>
                </article>
            ))}

            {loading && <p className="font-reading text-caption text-ink-muted">Opening the wall...</p>}
            {loadFailed && <p role="alert" className="font-reading text-caption text-ink mb-4">The words did not open. Please try again.</p>}
            {!loading && !loadFailed && items.length === 0 && (
                <p className="font-reading text-caption text-ink-muted">Nobody has left words yet.</p>
            )}
            {!loading && (loadFailed || next) && (
                <button type="button" onClick={() => load(next ?? undefined)} className="btn btn-quiet btn-sm">
                    {loadFailed ? 'Try again' : 'Show earlier words'}
                </button>
            )}
        </div>
    );
};

const AdminWall: React.FC = () => (
    <AdminLayout>
        <section className="pt-8 pb-24 px-[var(--page-gutter)]">
            <div className="max-w-3xl mx-auto">
                <h1 className="font-title text-page-title text-ink mb-2 tracking-[0.05em]">Words on the wall</h1>
                <p className="font-reading text-caption text-ink-muted mb-8">
                    Everything here is already public. Hide anything abusive; you can show it again.
                </p>
                <WallWords />
            </div>
        </section>
    </AdminLayout>
);

export default AdminWall;
