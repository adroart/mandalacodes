import React, { useEffect, useRef, useState } from 'react';
import { useProfile } from '../../lib/profile/context';
import { searchPlaces, type Place } from '../../lib/astrology/places';
import type { ProfileInputs } from '../../lib/profile/storage';
import { parseBirthTime, sayBirthTime } from '../../lib/profile/birthTime';

interface ProfileFormProps {
  initial?: ProfileInputs | null;
  onSaved?: () => void;
  /** The birth-time card: short labels, no hints, "Show my cards". */
  compact?: boolean;
}

const ProfileForm: React.FC<ProfileFormProps> = ({ initial, onSaved, compact = false }) => {
  const { save } = useProfile();
  const [date, setDate] = useState<string>(initial?.date ?? '');
  const [time, setTime] = useState<string>(initial?.time ?? '');
  const [placeQuery, setPlaceQuery] = useState<string>(initial?.place?.label ?? '');
  const [place, setPlace] = useState<Place | null>(initial?.place ?? null);
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchRetry, setSearchRetry] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const hasQuery = placeQuery.trim().length >= 2 && placeQuery !== place?.label;

  // Keep the keyboard-highlighted row scrolled into view inside the list.
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`#profile-place-opt-${activeIndex}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const onPlaceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      if (activeIndex >= 0) {
        e.preventDefault();
        selectPlace(suggestions[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  };

  // A failed download is distinct from a successful search with no matches.
  useEffect(() => {
    let active = true;
    setSearchError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!placeQuery || placeQuery === place?.label) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await searchPlaces(placeQuery, 24);
        if (active) { setSuggestions(results); setActiveIndex(-1); }
      } catch (err) {
        if (active) { setSuggestions([]); setSearchError(err instanceof Error ? err.message : 'City search is unavailable. Try again.'); }
      } finally {
        if (active) setSearching(false);
      }
    }, 180);
    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [placeQuery, place, searchRetry]);

  /* The button is never a dead grey block: pressed early, it says what is still
     needed and goes to the first field that needs it. */
  const birthTime = parseBirthTime(time);
  const missing: Array<{ id: string; text: string }> = [];
  if (!date) missing.push({ id: 'profile-date', text: 'Add your birth date.' });
  if (!birthTime) missing.push({ id: 'profile-time', text: time.trim() ? 'That time could not be read. Try 2:30 pm or 14:30.' : 'Add your birth time, like 2:30 pm or 14:30.' });
  if (!place) missing.push({ id: 'profile-place', text: placeQuery.trim() ? 'Choose your birth place from the list.' : 'Add the city you were born in.' });
  const [tried, setTried] = useState(false);
  const [timeLeft, setTimeLeft] = useState(false);
  const missingFor = (id: string) => (tried ? missing.find((m) => m.id === id)?.text : undefined);
  const timeProblem = missingFor('profile-time') ?? (timeLeft && time.trim() && !birthTime ? 'That time could not be read. Try 2:30 pm or 14:30.' : undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (missing.length > 0 || !place || !birthTime) {
      setTried(true);
      if (missing[0]) document.getElementById(missing[0].id)?.focus();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await save({ date, time: birthTime, place });
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong building your profile. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectPlace = (p: Place) => {
    setPlace(p);
    setPlaceQuery(p.label);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  return (
    <form className="profile-form" onSubmit={handleSubmit} noValidate>
      <div className="profile-form__field">
        <label htmlFor="profile-date" className="field-label profile-form__label">
          {compact ? 'Date' : 'Birth date'}
        </label>
        <input
          id="profile-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          /* Tab from the date jumps straight to birth time, skipping the native
             calendar button's internal tab stop. */
          onKeyDown={(e) => {
            if (e.key === 'Tab' && !e.shiftKey) {
              e.preventDefault();
              document.getElementById('profile-time')?.focus();
            }
          }}
          className="field profile-form__input"
          required
          autoComplete="bday"
          aria-invalid={!!missingFor('profile-date')}
          aria-describedby={missingFor('profile-date') ? 'profile-date-note' : undefined}
        />
        {missingFor('profile-date') && <p id="profile-date-note" className="profile-form__error">{missingFor('profile-date')}</p>}
      </div>

      <div className="profile-form__field">
        <label htmlFor="profile-time" className="field-label profile-form__label">
          {compact ? 'Time' : 'Birth time'}
        </label>
        {/* Plain text, read the way people write a time (lib/profile/birthTime).
           Nothing is rewritten while typing; the time is said back in words
           beneath, so a morning typed for an afternoon is seen at once. */}
        <input
          id="profile-time"
          type="text"
          value={time}
          onChange={(e) => { setTime(e.target.value); setTimeLeft(false); }}
          onBlur={() => setTimeLeft(true)}
          className="field profile-form__input"
          placeholder="2:30 pm or 14:30"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={!!timeProblem}
          aria-describedby="profile-time-note"
        />
        <p id="profile-time-note" className={timeProblem ? 'profile-form__error' : 'profile-form__help'} aria-live="polite">
          {timeProblem ?? (birthTime ? sayBirthTime(birthTime) : compact ? '' : 'As exact as you can: every minute matters for the moving positions.')}
        </p>
      </div>

      <div className="profile-form__field">
        <label htmlFor="profile-place" className="field-label profile-form__label">
          {compact ? 'Place' : 'Birth place'}
        </label>
        <input
          id="profile-place"
          type="text"
          value={placeQuery}
          onChange={(e) => {
            setPlaceQuery(e.target.value);
            setPlace(null);
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
          onKeyDown={onPlaceKeyDown}
          className="field profile-form__input"
          placeholder={compact ? 'City' : 'Type a city, then pick from the list'}
          autoComplete="off"
          role="combobox"
          aria-expanded={showSuggestions && suggestions.length > 0}
          aria-controls="profile-place-list"
          aria-activedescendant={activeIndex >= 0 ? `profile-place-opt-${activeIndex}` : undefined}
          required
          aria-invalid={!!missingFor('profile-place')}
          aria-describedby={missingFor('profile-place') ? 'profile-place-note' : undefined}
        />
        {missingFor('profile-place') && !(showSuggestions && hasQuery) && <p id="profile-place-note" className="profile-form__error">{missingFor('profile-place')}</p>}
        {showSuggestions && hasQuery && (
          suggestions.length > 0 ? (
            <ul
              id="profile-place-list"
              ref={listRef}
              className="profile-form__suggestions"
              role="listbox"
            >
              {suggestions.map((s, i) => (
                <li
                  key={`${s.lat}_${s.lng}_${s.tzId}`}
                  id={`profile-place-opt-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                >
                  <button
                    type="button"
                    className={`profile-form__suggestion${i === activeIndex ? ' is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectPlace(s);
                    }}
                  >
                    <span className="profile-form__suggestion-label">{s.label}</span>
                    <span className="profile-form__suggestion-tz">{s.tzId}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="profile-form__suggestions-empty">
              {searchError ?? (searching ? 'Searching cities…' : 'No match yet. Try the nearest larger city or town.')}
              {searchError && <button type="button" className="underline ml-2" onMouseDown={event => event.preventDefault()} onClick={() => setSearchRetry(value => value + 1)}>Retry city search</button>}
            </p>
          )
        )}
        {place && !compact && (
          <p className="profile-form__help">
            Time zone found: {place.tzId.replace(/_/g, ' ')}
          </p>
        )}
      </div>

      {error && <p className="profile-form__error" role="alert">{error}</p>}

      <button type="submit" className="btn btn-primary profile-form__submit" disabled={submitting}>
        {submitting ? 'Building' : compact ? 'Show my cards' : 'Build my profile'}
      </button>

      <style>{`
        .profile-form {
          max-width: 460px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }
        .profile-form__field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          position: relative;
        }
        /* Field, label and button sizes come from the master controls in
           src/theme.css (.field, .field-label, .btn). */
        .profile-form__input[aria-invalid='true'] {
          border-color: var(--color-danger-border);
        }
        .profile-form__help {
          font-family: var(--font-ui);
          font-size: var(--text-caption);
          margin: 0;
          color: var(--color-ink-muted);
        }
        .profile-form__help:empty { display: none; }
        .profile-form__error {
          font-family: var(--font-ui);
          font-size: var(--text-caption);
          margin: 0;
          color: var(--color-danger-text);
        }
        .profile-form__suggestions {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          z-index: 20;
          background: var(--color-paper-50);
          border: 1px solid color-mix(in oklab, var(--color-wood-600) 28%, transparent);
          border-radius: 6px;
          margin: 6px 0 0;
          padding: 4px;
          list-style: none;
          /* Tall enough to show ~9 rows; the index returns up to 24 so the
             list scrolls. min() keeps it inside short viewports (mobile). */
          max-height: min(60vh, 420px);
          overflow-y: auto;
          overscroll-behavior: contain;
          box-shadow: 0 14px 38px -10px rgba(0, 0, 0, 0.32);
        }
        .profile-form__suggestion {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 2px;
          width: 100%;
          padding: 11px 14px;
          background: transparent;
          border: 0;
          border-radius: 4px;
          text-align: left;
          cursor: pointer;
          transition: background 0.12s;
        }
        .profile-form__suggestion:hover,
        .profile-form__suggestion.is-active {
          background: color-mix(in oklab, var(--color-bronze-400) 16%, transparent);
        }
        .profile-form__suggestion-label {
          font-family: var(--font-ui);
          font-size: 17px;
          line-height: 1.2;
          color: var(--color-wood-900);
        }
        .profile-form__suggestion-tz {
          font-family: var(--font-ui);
          font-size: var(--text-label);
          color: var(--color-wood-600);
          letter-spacing: 0.1em;
        }
        .profile-form__suggestions-empty {
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          z-index: 20;
          margin: 6px 0 0;
          padding: 12px 14px;
          background: var(--color-paper-50);
          border: 1px solid color-mix(in oklab, var(--color-wood-600) 28%, transparent);
          border-radius: 6px;
          box-shadow: 0 14px 38px -10px rgba(0, 0, 0, 0.32);
          font-family: var(--font-ui);
          font-size: 12px;
          color: var(--color-wood-600);
        }
      `}</style>
    </form>
  );
};

export default ProfileForm;
