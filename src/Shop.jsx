import { useEffect, useState } from "react";

const URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:3000/bolts";

export default function Shop() {
  const [book, setBook] = useState(null);
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [count, setCount] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");

  async function load() {
    setLoadError("");
    try {
      const response = await fetch(URL);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setBook(data);
    } catch {
      setLoadError("Could not load the counter. Start the server and try again.");
    }
  }

  useEffect(() => { load(); }, []);

  async function send(method) {
    setBusy(true);
    const text = count.trim();
    const body = { name, boxes: /^[0-9]+$/.test(text) ? Number(text) : text };
    try {
      const response = await fetch(URL, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await response.json();
      if (!response.ok) {
        setNote(data.error);
        return;
      }
      setBook(data);
      setNote("");
      setName("");
      setCount("");
    } catch {
      setNote("Could not reach the server. Your last book is still shown.");
    } finally {
      setBusy(false);
    }
  }

  const boxes = book?.rows.reduce((total, row) => total + row.boxes, 0) || 0;

  return (
    <div className="page">
      <header className="topbar">
        <a className="brand" href="/" aria-label="The bolt counter home">
          <span className="bolt-mark" aria-hidden="true">⬡</span>
          <span>COUNTER BOOK</span>
        </a>
        <span className="lab-tag">LAB 11 <span>/</span> 247251</span>
      </header>
      <main>
        <div className="intro">
          <div>
            <p className="eyebrow">THE HARDWARE SHOP</p>
            <h1>The bolt counter<span>.</span></h1>
            <p className="subtitle">Every box, every customer, all in one book.</p>
          </div>
          <div className="price"><span>PRICE PER BOX</span><strong>81</strong><small>80 + roll digit 1</small></div>
        </div>

        {!book ? (
          <section className="panel loading" aria-live="polite">
            {loadError ? <><p role="alert">{loadError}</p><button onClick={load}>Try again</button></> : <p>Loading</p>}
          </section>
        ) : (
          <>
            <div className="workspace">
              <section className="panel ledger" aria-labelledby="book-title">
                <div className="panel-heading"><h2 id="book-title">The book</h2><span>{book.rows.length} customers</span></div>
                <table>
                  <thead><tr><th scope="col">Customer</th><th scope="col">Boxes</th><th scope="col">Money</th></tr></thead>
                  <tbody>
                    {book.rows.map((row, i) => (
                      <tr key={row._id || row.name}>
                        <td><span className="row-number">{String(i + 1).padStart(2, "0")}</span>{row.name}</td>
                        <td>{row.boxes}</td><td>{row.money}</td>
                      </tr>
                    ))}
                    {book.rows.length === 0 && <tr><td colSpan="3">The counter is empty. Add the first customer.</td></tr>}
                  </tbody>
                </table>
                <div className="book-foot"><span>Total boxes</span><strong>{boxes}</strong></div>
              </section>
              <section className="panel entry" aria-labelledby="entry-title">
                <p className="eyebrow">UPDATE THE BOOK</p>
                <h2 id="entry-title">A sale at the counter</h2>
                <p className="entry-help">Add a customer, or change their box count.</p>
                <form noValidate onSubmit={(event) => { event.preventDefault(); send("POST"); }}>
                  <label htmlFor="name">Name</label>
                  <input id="name" name="name" placeholder="e.g. Ali" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
                  <label htmlFor="boxes">Boxes</label>
                  <input id="boxes" name="boxes" type="text" inputMode="numeric" placeholder="e.g. 3" autoComplete="off" value={count} onChange={(e) => setCount(e.target.value)} />
                  <div className="actions">
                    <button type="submit" disabled={busy}>Add</button>
                    <button className="secondary" type="button" disabled={busy} onClick={() => send("PUT")}>Change</button>
                  </div>
                  <p className="note" role="status" aria-live="polite">{busy ? "Saving…" : note}</p>
                </form>
              </section>
            </div>
            <section className="money-bar" aria-label="Counter total" aria-live="polite">
              <div><p className="eyebrow">THE COUNTER TOTAL</p><p className="money">Money <strong>{book.sum}</strong></p></div>
              <p className="calculation">{boxes} boxes <span>×</span> 81 per box</p>
            </section>
          </>
        )}
      </main>
      <footer><span>Syed Aqib Hassan Hashmi <span className="footer-dot">·</span> BSCS-F24-A</span><span>Express + MongoDB + React</span></footer>
    </div>
  );
}
