import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { selectAuthMenus, selectAuthPermissions, selectAuthUser } from "../../redux/slices/authSlice";
import { buildAccessContext, getRouteAccess } from "../../config/accessRules";
import { MdMenuBook, MdArrowForward, MdSearch } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import { GUIDE_SECTIONS } from "./settingsGuideContent";
import "./SettingsGuide.css";

/** One page that explains every setting: what it does, an example, where it is. */
export default function SettingsGuide() {
  const [query, setQuery] = useState("");
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const access = useMemo(() => buildAccessContext(user, menus, permissions), [user, menus, permissions]);
  const canOpen = (path) => Boolean(path) && getRouteAccess(String(path).split("?")[0], access).allowed;
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) =>
        [item.name, item.what, item.example, item.where].join(" ").toLowerCase().includes(q)
      ),
    })).filter((section) => section.items.length > 0);
  }, [query]);

  return (
    <PageShell>
      <PageHeader
        icon={<MdMenuBook />}
        title="Settings guide"
        subtitle="What each setting does, an example, and where to change it."
      />

      <div className="sg-toolbar">
        <div className="sg-search">
          <MdSearch aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search settings"
          />
        </div>
        <nav className="sg-jump" aria-label="Guide sections">
          {GUIDE_SECTIONS.map((section) => (
            <a key={section.id} href={`#sg-${section.id}`}>
              {section.title}
            </a>
          ))}
        </nav>
      </div>

      {sections.length === 0 && <p className="text-muted">Nothing matches "{query}".</p>}

      {sections.map((section) => (
        <section key={section.id} id={`sg-${section.id}`} className="sg-section">
          <h2 className="sg-section-title">{section.title}</h2>
          {section.intro && <p className="sg-intro">{section.intro}</p>}
          <div className="sg-grid">
            {section.items.map((item) => (
              <article key={item.name} className="sg-card">
                <h3 className="sg-card-title">{item.name}</h3>
                <p className="sg-what">{item.what}</p>
                <div className="sg-example">
                  <span>Example</span>
                  {item.example}
                </div>
                <div className="sg-where">
                  <span className="sg-where-text">{item.where}</span>
                  {canOpen(item.path) && (
                    <Link to={item.path} className="sg-open">
                      Open <MdArrowForward aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </PageShell>
  );
}
