import React from 'react';
import {Link} from 'react-router-dom';
import {Instagram,ArrowUpRight} from 'lucide-react';
export default function Footer(){return <footer id="footer" className="footer"><div><div className="brand footer-brand streetrage-logo"><span>ST</span><b>R<small>AGE</small></b><span>EET</span></div><p>Beat the trend. Own your street.</p></div><div className="footer-links"><a href="/#collection">Shop collection</a><Link to="/admin/login">Admin</Link><a href="mailto:hello@streetrage.in">Contact</a><a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram <ArrowUpRight size={13}/></a></div><small>© {new Date().getFullYear()} STREETRAGE. ALL RIGHTS RESERVED.</small></footer>}
