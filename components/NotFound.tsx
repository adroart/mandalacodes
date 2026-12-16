
import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useMetaTags } from '../hooks/useMetaTags';
import { claimSeoTitle } from '../useSeoMeta';

const NotFound: React.FC = () => {
    const navigate = useNavigate();

    // The site shell must not overwrite this title with the default one.
    useEffect(() => claimSeoTitle(), []);
    useMetaTags({ title: 'Page not found', description: 'This page does not exist or has moved.' });
    useEffect(() => {
        const meta = document.createElement('meta');
        meta.name = 'robots';
        meta.content = 'noindex';
        document.head.appendChild(meta);
        return () => meta.remove();
    }, []);

    return (
        <section className="bg-page-paper min-h-screen pt-32 pb-32 px-6 flex items-center justify-center">
            <div className="max-w-xl text-center">
                <span className="font-label text-label uppercase tracking-[0.2em] text-accent block mb-6 font-semibold">404</span>
                <h1 className="font-display text-5xl md:text-7xl text-ink mb-6 font-medium">
                    Page Not Found
                </h1>
                <p className="font-reading text-card-title text-ink-muted mb-8 leading-[1.6] font-light">
                    The page you're looking for doesn't exist or has been moved.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <Link
                        to="/universal-language"
                        className="btn btn-primary"
                    >
                        Open the deck <ArrowRight size={14} />
                    </Link>
                    <Link
                        to="/atlas"
                        className="btn btn-secondary"
                    >
                        Explore the Atlas
                    </Link>
                    <button
                        onClick={() => navigate(-1)}
                        className="btn btn-quiet"
                    >
                        Go back
                    </button>
                </div>
            </div>
        </section>
    );
};

export default NotFound;
