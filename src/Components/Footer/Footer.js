import React from 'react';
import { SAAS_NAME } from '../../config/brand';
import './Footer.css';

/** Light footer at the bottom of every page. */
function Footer() {
  return (
    <footer className="app-footer" aria-label="Product information">
      <span>
        Powered by <span className="app-footer-brand">{SAAS_NAME}</span>
      </span>
      <span className="app-footer-dot" aria-hidden="true">·</span>
      <span className="app-footer-copy">© {new Date().getFullYear()} FlareMindsTech</span>
    </footer>
  );
}

export default Footer;
