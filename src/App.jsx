import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, Gift, Heart, Info,
  LockKeyhole, LogOut, MapPin, Sparkles, Snowflake, UserRound, X,
} from 'lucide-react';
import { gifts } from './gifts.js';
import {
  createEmptyStore, loadStore, registerParticipant, removeParticipant,
  saveStore, signInParticipant, signOutParticipant, spinParticipant, STORAGE_KEY,
} from './storage.js';
import {
  createAdminPasscode, readAdminPasscode, verifyAdminPasscode,
} from './adminPasscode.js';

function initialAppState() {
  try {
    return { store: loadStore(), storageError: '' };
  } catch (error) {
    return { store: createEmptyStore(), storageError: error.message };
  }
}

function Snowfall() {
  const flakes = useMemo(() => Array.from({ length: 34 }, (_, index) => ({
    left: `${(index * 37 + 13) % 100}%`,
    '--delay': `${(index * 1.7) % 17}s`,
    '--duration': `${12 + ((index * 7) % 13)}s`,
    '--size': `${3 + ((index * 11) % 6)}px`,
    '--opacity': 0.28 + ((index * 3) % 6) / 10,
  })), []);
  return <div className="snowfall" aria-hidden="true">{flakes.map((flake, index) => <i key={index} style={{ ...flake }} />)}</div>;
}

function Header({ page, setPage, participant, onSignOut }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('home'); }}>
        <span className="brand-mark"><Snowflake size={20} strokeWidth={2.2} /></span>
        <span>evergreen<span className="brand-period">.</span></span>
      </a>
      <nav className="topnav" aria-label="Main navigation">
        {participant && <span className="signed-in"><span className="status-dot" /> Welcome, {participant.name.split(' ')[0]}</span>}
        {page === 'gifts' && <button className="text-button" onClick={() => setPage('home')}><ArrowLeft size={16} /> Back to your draw</button>}
        {participant && <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={onSignOut}><LogOut size={17} /></button>}
        {!participant && <button className="admin-link" onClick={() => setPage(page === 'admin' ? 'home' : 'admin')}><UserRound size={14} /> Organiser</button>}
      </nav>
    </header>
  );
}

function Ornament({ children, className = '' }) {
  return <span className={`ornament ${className}`} aria-hidden="true">{children}</span>;
}

function Register({ onRegister, onSignIn, error, locked }) {
  const [mode, setMode] = useState('register');
  const [fullName, setFullName] = useState('');
  const [address, setAddress] = useState('');
  const registering = mode === 'register';

  return (
    <main className="page-wrap">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> A LITTLE CHRISTMAS MAGIC <span className="eyebrow-line" /></div>
          <h1>The joy of giving,<br /><em>beautifully</em> wrapped.</h1>
          <p className="hero-description">Gather your favourite people, leave the rest to a little holiday magic, and make someone’s Christmas extra special.</p>
          <div className="hero-notes">
            <span><span className="note-icon"><Info size={16} /></span> One shared browser</span>
            <span><span className="note-icon"><Heart size={16} /></span> One lovely surprise each</span>
          </div>
          <div className="hero-decoration" aria-hidden="true">
            <span className="bough bough-one">✳</span><span className="bough bough-two">✳</span>
            <div className="gift-illustration"><div className="gift-box"><span /><i /></div><div className="gift-bow">⌁</div><div className="gift-shadow" /></div>
          </div>
        </div>
        <div className="register-panel">
          <div className="panel-kicker"><span className="mini-star">✦</span> {registering ? 'YOUR INVITATION' : 'WELCOME BACK'}</div>
          <h2>{registering ? <>Join the little<br />Christmas tradition.</> : <>Find your place<br />in the circle.</>}</h2>
          <p className="panel-description">{registering ? 'Add your details to join the guest list on this browser.' : 'Enter the same name and address you used to register on this browser.'}</p>
          {locked && registering ? (
            <div className="notice-card"><LockKeyhole size={18} /><span>The draw has started. New registrations are closed.</span></div>
          ) : (
            <form onSubmit={(event) => {
              event.preventDefault();
              if (registering) onRegister({ fullName, address });
              else onSignIn({ fullName, address });
            }}>
              <label htmlFor="fullName">Your full name</label>
              <div className="input-wrap"><UserRound size={17} /><input id="fullName" autoComplete="name" required minLength={2} maxLength={100} placeholder="e.g. Jamie Parker" value={fullName} onChange={(event) => setFullName(event.target.value)} /></div>
              <label htmlFor="address">Complete address</label>
              <div className="input-wrap address-input"><MapPin size={17} /><textarea id="address" autoComplete="street-address" required minLength={8} maxLength={300} rows={3} placeholder="House / street, city, state & PIN code" value={address} onChange={(event) => setAddress(event.target.value)} /></div>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button button-green register-button" type="submit">{registering ? 'Count me in' : 'Continue'} <ArrowRight size={17} /></button>
              <p className="form-footnote"><AlertTriangle size={12} /> Saved only in this browser—not a private account.</p>
            </form>
          )}
          <button className="mode-switch" onClick={() => { setError(''); setMode(registering ? 'login' : 'register'); }}>
            {registering ? 'Already registered on this browser? Sign in' : 'New to the guest list? Register'}
          </button>
          <div className="panel-footer"><span>THE MORE, THE MERRIER</span><span className="footer-stars">✦ &nbsp; ✦ &nbsp; ✦</span></div>
        </div>
      </section>
      <section className="steps-section" aria-label="How it works">
        <div className="section-title"><span>MADE FOR MAKING MEMORIES</span><h2>Three little steps to Christmas joy</h2></div>
        <div className="steps-grid">
          {[['01', 'Join the circle', 'Add your name and address on this device.', UserRound], ['02', 'Spin for a surprise', 'Your one-time spin reveals your special someone.', Sparkles], ['03', 'Make their day', 'Find a thoughtful little gift they’ll love.', Gift]].map(([number, title, copy, Icon]) => (
            <article className="step-card" key={number}><span className="step-number">{number}</span><span className="step-icon"><Icon size={20} /></span><h3>{title}</h3><p>{copy}</p></article>
          ))}
        </div>
      </section>
    </main>
  );
}

function Wheel({ roster, rotation, spinning }) {
  const size = roster.length;
  const colors = ['#b52f3b', '#1d5845', '#d2a554', '#386e5b', '#9c3943', '#cc8747'];
  const radius = 190;
  const center = 210;
  const segment = 360 / Math.max(size, 1);
  const polar = (angle, distance) => ({
    x: center + distance * Math.cos((angle * Math.PI) / 180),
    y: center + distance * Math.sin((angle * Math.PI) / 180),
  });
  const paths = roster.map((person, index) => {
    const start = -90 + index * segment;
    const end = start + segment;
    const first = polar(start, radius);
    const last = polar(end, radius);
    const largeArc = segment > 180 ? 1 : 0;
    return { person, index, path: `M ${center} ${center} L ${first.x} ${first.y} A ${radius} ${radius} 0 ${largeArc} 1 ${last.x} ${last.y} Z` };
  });
  return (
    <div className="wheel-frame">
      <div className="wheel-pointer" aria-hidden="true"><span /></div>
      <div className={`wheel-outer ${spinning ? 'is-spinning' : ''}`} style={{ transform: `rotate(${rotation}deg)` }}>
        <svg className="wheel-svg" viewBox="0 0 420 420" role="img" aria-label={`${size} names on the Secret Santa wheel`}>
          <circle cx="210" cy="210" r="205" fill="#fffdf7" />
          {paths.map(({ person, index, path }) => {
            const mid = -90 + (index + 0.5) * segment;
            const label = polar(mid, size > 12 ? 119 : size > 8 ? 128 : 135);
            return (
              <g key={person.id}>
                <path d={path} fill={colors[index % colors.length]} stroke="#fffdf7" strokeWidth="2" />
                <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${mid + 90}, ${label.x}, ${label.y})`} className="wheel-label">{person.name.length > 15 ? `${person.name.slice(0, 13)}…` : person.name}</text>
              </g>
            );
          })}
          <circle cx="210" cy="210" r="37" fill="#fffaf0" stroke="#d3ae69" strokeWidth="4" />
          <text x="210" y="207" textAnchor="middle" className="wheel-center">✦</text>
          <text x="210" y="223" textAnchor="middle" className="wheel-center-small">SANTA</text>
        </svg>
      </div>
    </div>
  );
}

function Participant({ data, onSpin, error, rotation, spinning, onSeeGifts }) {
  const canSpin = data.roster.length >= 2 && !data.participant.hasSpun;
  return (
    <main className="page-wrap draw-page">
      <div className="draw-heading">
        <div className="eyebrow"><span className="eyebrow-line" /> THE CHRISTMAS DRAW <span className="eyebrow-line" /></div>
        <h1>Let the magic <em>begin.</em></h1>
        <p>Your special someone is just one little spin away.</p>
      </div>
      <div className="draw-layout">
        <section className="wheel-card">
          <div className="wheel-topline"><span><span className="green-dot" /> THE GUEST LIST</span><span>{data.roster.length} {data.roster.length === 1 ? 'guest' : 'guests'}</span></div>
          {data.roster.length >= 2 ? <Wheel roster={data.roster} rotation={rotation} spinning={spinning} /> : <div className="waiting-wheel"><Snowflake size={40} /><strong>Waiting for more friends</strong><span>Invite one more person to join using this same browser.</span></div>}
          <div className="wheel-caption"><span className="tiny-snowflake">❄</span> Everyone gets a different someone <span className="tiny-snowflake">❄</span></div>
        </section>
        <section className="draw-side">
          {!data.participant.hasSpun ? (
            <div className="draw-invite">
              <span className="round-icon"><Gift size={20} /></span>
              <span className="panel-kicker">YOUR SECRET SANTA MOMENT</span>
              <h2>Who will you<br />make smile?</h2>
              <p>Take a breath, make a wish, and let the wheel do its thing.</p>
              {data.roster.length < 2 && <div className="notice-card small"><UserRound size={16} /> The draw opens once another guest joins.</div>}
              {data.locked && <div className="notice-card small"><LockKeyhole size={16} /> The draw has started — your match is ready when you spin.</div>}
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button button-red spin-button" onClick={onSpin} disabled={!canSpin}>{spinning ? <><span className="button-spinner" /> Your magic is on its way…</> : <>Spin the wheel <Sparkles size={16} /></>}</button>
              <div className="local-note"><AlertTriangle size={13} /> Matches are stored in this browser and are not confidential.</div>
            </div>
          ) : (
            <div className="result-card">
              <span className="result-sparkle">✦ &nbsp; ✧ &nbsp; ✦</span>
              <span className="panel-kicker">YOUR SECRET SANTA IS</span>
              <div className="result-gift"><Gift size={27} /></div>
              <h2>{data.recipient}<span>!</span></h2>
              <p>A little holiday magic says you’re making <strong>{data.recipient}</strong>’s Christmas brighter this year.</p>
              <button className="button button-green" onClick={onSeeGifts}>Find a lovely gift <Gift size={17} /></button>
              <div className="local-note"><AlertTriangle size={13} /> Keep this browser private if you want to keep your match secret.</div>
            </div>
          )}
          <div className="draw-footnote"><span>❄</span> MADE WITH A LITTLE HOLIDAY MAGIC</div>
        </section>
      </div>
      <div className="draw-privacy"><Info size={15} /> This guest list is saved only in the current browser.</div>
    </main>
  );
}

function GiftShop({ onBack }) {
  return (
    <main className="page-wrap gifts-page">
      <div className="draw-heading">
        <div className="eyebrow"><span className="eyebrow-line" /> THE THOUGHTFUL LITTLE THING <span className="eyebrow-line" /></div>
        <h1>A gift that says <em>you care.</em></h1>
        <p>Small, lovely finds for making someone’s season brighter.</p>
      </div>
      <div className="gift-budget"><span className="budget-icon"><Gift size={17} /></span><span><strong>Little gifts, big cheer</strong><small>Our gift ideas are between ₹500 and ₹600</small></span><span className="budget-pill">₹500 — ₹600</span></div>
      <div className="gift-grid">
        {gifts.map((gift, index) => (
          <article className="gift-card" key={gift.name}>
            <div className={`gift-photo ${gift.tone}`}><img src={gift.image} alt={gift.name} loading={index > 2 ? 'lazy' : 'eager'} /><span className="gift-tag">A LITTLE FAVOURITE</span><span className="gift-heart"><Heart size={15} /></span></div>
            <div className="gift-info"><div><h2>{gift.name}</h2><p>{gift.detail}</p></div><strong className="gift-price">₹{gift.price}</strong></div>
            <div className="retailer-actions">
              <a className="retailer-button amazon-button" href={gift.amazon} target="_blank" rel="noopener noreferrer">BUY ON AMAZON <ArrowRight size={14} /></a>
              <a className="retailer-button flipkart-button" href={gift.flipkart} target="_blank" rel="noopener noreferrer">BUY ON FLIPKART <ArrowRight size={14} /></a>
            </div>
          </article>
        ))}
      </div>
      <p className="price-disclaimer"><Info size={15} /> Prices and availability can change at the retailer. Each link opens a matching gift search filtered to the ₹500–₹600 range.</p>
      <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Back to your Secret Santa</button>
    </main>
  );
}

function Admin({ participants, locked, onRemove, onExit }) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [passcodeState, setPasscodeState] = useState(() => {
    try {
      return { record: readAdminPasscode(), storageError: '' };
    } catch (storageError) {
      return { record: null, storageError: storageError.message };
    }
  });

  const setupRequired = !passcodeState.record;
  const unlock = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (passcodeState.storageError) throw new Error(passcodeState.storageError);
      if (setupRequired) {
        if (passcode !== confirmPasscode) throw new Error('The passcodes do not match.');
        const record = await createAdminPasscode(passcode);
        setPasscodeState({ record, storageError: '' });
      } else if (!await verifyAdminPasscode(passcode)) {
        throw new Error('That organiser passcode is not correct.');
      }
      setPasscode('');
      setConfirmPasscode('');
      setUnlocked(true);
    } catch (unlockError) {
      setError(unlockError.message);
    } finally {
      setBusy(false);
    }
  };

  if (!unlocked) return (
    <main className="admin-shell">
      <div className="admin-login-card">
        <span className="round-icon"><LockKeyhole size={20} /></span>
        <div className="panel-kicker">ORGANISER ACCESS</div>
        <h1>{setupRequired ? <>Set your<br /><em>organiser passcode.</em></> : <>Welcome back,<br /><em>holiday helper.</em></>}</h1>
        <p>{setupRequired ? 'Create a passcode to add a casual lock to the organiser section on this browser.' : 'Enter your organiser passcode to view guest details and matches.'}</p>
        <div className="notice-card local-admin-notice"><AlertTriangle size={16} /> This frontend-only passcode is a casual barrier, not security. Browser users can bypass it or inspect saved data.</div>
        <form onSubmit={unlock}>
          <label htmlFor="adminPasscode">{setupRequired ? 'New passcode (at least 8 characters)' : 'Organiser passcode'}</label>
          <div className="input-wrap"><LockKeyhole size={17} /><input id="adminPasscode" type="password" autoComplete={setupRequired ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} value={passcode} onChange={(event) => setPasscode(event.target.value)} /></div>
          {setupRequired && <>
            <label htmlFor="confirmAdminPasscode">Confirm passcode</label>
            <div className="input-wrap"><LockKeyhole size={17} /><input id="confirmAdminPasscode" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPasscode} onChange={(event) => setConfirmPasscode(event.target.value)} /></div>
          </>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-green register-button" disabled={busy || Boolean(passcodeState.storageError)}>{busy ? 'Checking…' : setupRequired ? 'Set passcode and continue' : 'Unlock organiser'} <ArrowRight size={17} /></button>
        </form>
        <button className="back-link" onClick={onExit}><ArrowLeft size={15} /> Back to the party</button>
      </div>
    </main>
  );

  return (
    <main className="admin-page page-wrap">
      <div className="admin-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> THE ORGANISER’S CORNER</div><h1>Your guest <em>list.</em></h1><p>Guest details saved on this browser.</p></div><button className="admin-logout" onClick={onExit}><ArrowLeft size={15} /> Back to the party</button></div>
      <div className="notice-card local-admin-notice"><AlertTriangle size={17} /> Local-only organiser view. The passcode is a casual lock; it does not protect data from someone using this browser.</div>
      <div className="admin-stats">
        <div className="stat-card"><span className="stat-icon"><UserRound size={18} /></span><span><strong>{participants.length}</strong><small>Registered guests</small></span></div>
        <div className="stat-card"><span className="stat-icon"><Check size={18} /></span><span><strong>{participants.filter((person) => person.hasSpun).length}</strong><small>Spins completed</small></span></div>
        <div className="stat-card"><span className="stat-icon"><LockKeyhole size={18} /></span><span><strong>{locked ? 'Draw started' : 'Open'}</strong><small>Registration status</small></span></div>
      </div>
      <div className="admin-table-wrap">
        <div className="table-heading"><div><h2>Guests &amp; matches</h2><p>Every guest’s local registration and saved match.</p></div><span className="secure-label"><Info size={14} /> LOCAL ONLY</span></div>
        <div className="table-scroll">
          <table><thead><tr><th>GUEST</th><th>ADDRESS</th><th>SPIN STATUS</th><th>SECRET MATCH</th><th /></tr></thead>
            <tbody>{participants.length ? participants.map((person) => (
              <tr key={person.id}><td><span className="guest-avatar">{person.name.slice(0, 1).toUpperCase()}</span><strong>{person.name}</strong></td><td className="address-cell">{person.address}</td><td><span className={`status-pill ${person.hasSpun ? 'complete' : ''}`}><i />{person.hasSpun ? 'Spun' : 'Waiting'}</span></td><td className="match-cell">{person.recipient ?? <span className="muted">Not drawn yet</span>}</td><td>{!locked && <button className="remove-button" onClick={() => onRemove(person)} aria-label={`Remove ${person.name}`} title="Remove guest"><X size={15} /></button>}</td></tr>
            )) : <tr><td className="empty-table" colSpan="5">No guests just yet. Their names will appear here when they join.</td></tr>}</tbody>
          </table>
        </div>
        <div className="table-foot"><Info size={14} /> Guest data is saved in this browser only. Clearing its site data permanently deletes the draw.</div>
      </div>
      {locked && <div className="notice-card admin-lock"><LockKeyhole size={17} /> The guest list is locked because the draw has started. No more edits can be made.</div>}
    </main>
  );
}

export default function App() {
  const [page, setPage] = useState('home');
  const [appState, setAppState] = useState(initialAppState);
  const [error, setError] = useState('');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const store = appState.store;

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      try {
        setAppState({ store: loadStore(), storageError: '' });
        setError('');
      } catch (storageError) {
        setError(storageError.message);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!spinning) return undefined;
    const timer = window.setTimeout(() => setSpinning(false), 4100);
    return () => window.clearTimeout(timer);
  }, [spinning]);

  const persist = (next) => {
    if (appState.storageError) {
      setError(appState.storageError);
      return false;
    }
    try {
      saveStore(next);
      setAppState({ store: next, storageError: '' });
      setError('');
      return true;
    } catch {
      setError('Could not save your changes in this browser. Check available storage and try again.');
      return false;
    }
  };

  const onRegister = (form) => {
    try {
      const next = registerParticipant(store, form);
      if (persist(next)) setPage('home');
    } catch (registrationError) {
      setError(registrationError.message);
    }
  };

  const onSignIn = (form) => {
    try {
      const next = signInParticipant(store, form);
      if (persist(next)) setPage('home');
    } catch (signInError) {
      setError(signInError.message);
    }
  };

  const onSignOut = () => {
    if (persist(signOutParticipant(store))) setPage('home');
  };

  const current = store.participants.find((person) => person.id === store.activeParticipantId) ?? null;
  const participant = current ? { id: current.id, name: current.name, hasSpun: current.hasSpun } : null;
  const roster = store.participants.map(({ id, name }) => ({ id, name }));
  const recipient = current?.recipientId
    ? store.participants.find((person) => person.id === current.recipientId)?.name ?? null
    : null;
  const viewData = { participant, roster, recipient, locked: store.locked };

  const onSpin = () => {
    if (!current || spinning) return;
    setError('');
    try {
      const result = spinParticipant(store, current.id);
      if (!persist(result.state)) return;
      const targetIndex = result.state.participants.findIndex((person) => person.name === result.recipient);
      const segment = 360 / result.state.participants.length;
      const mid = -90 + (targetIndex + 0.5) * segment;
      const target = ((-90 - mid) % 360 + 360) % 360;
      setRotation((value) => value + 360 * 5 + target);
      setSpinning(true);
    } catch (spinError) {
      setError(spinError.message);
    }
  };

  const onRemove = (person) => {
    if (!window.confirm(`Remove ${person.name} from the guest list?`)) return;
    try {
      persist(removeParticipant(store, person.id));
    } catch (removeError) {
      setError(removeError.message);
    }
  };

  const adminParticipants = store.participants.map((person) => ({
    ...person,
    recipient: store.participants.find((candidate) => candidate.id === person.recipientId)?.name ?? null,
  }));
  const locked = store.locked;

  return (
    <div className="app-shell">
      <Snowfall />
      <div className="ambient ambient-left" aria-hidden="true" /><div className="ambient ambient-right" aria-hidden="true" />
      <Ornament className="ornament-left">✳</Ornament><Ornament className="ornament-right">✳</Ornament>
      <Header page={page} setPage={setPage} participant={participant} onSignOut={onSignOut} />
      {appState.storageError && <div className="storage-warning" role="alert"><AlertTriangle size={16} /> {appState.storageError}</div>}
      {error && <div className="storage-warning" role="alert"><AlertTriangle size={16} /> {error}</div>}
      {page === 'admin' ? <Admin participants={adminParticipants} locked={locked} onRemove={onRemove} onExit={() => setPage('home')} /> :
        page === 'gifts' && participant?.hasSpun ? <GiftShop onBack={() => setPage('home')} /> :
          participant ? <Participant data={viewData} onSpin={onSpin} error={error} rotation={rotation} spinning={spinning} onSeeGifts={() => setPage('gifts')} /> :
            <Register onRegister={onRegister} onSignIn={onSignIn} error={error} locked={locked} />}
      <footer className="site-footer"><span>evergreen<span className="brand-period">.</span></span><span>Made for giving, made with love <Heart size={12} fill="currentColor" /></span><button onClick={() => setPage('admin')}><UserRound size={12} /> ORGANISER</button></footer>
    </div>
  );
}
