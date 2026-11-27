/* =========================================================================
   Domain lock
   -------------------------------------------------------------------------
   Only local development and the official Pipy Games host may run the game.
   Any other host shows a three-second notice, then redirects to the official
   URL.  The single-file offline build is allowed through file:// so buyers
   can play without a server (there is no host to protect in that case).
   ========================================================================= */

export const DOMAINS_CONFIG = {
  enabled: true,
  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "::1",
    "pipygames.com",
    "www.pipygames.com",
  ],
  allowedProtocols: ["http:", "https:", "file:"],
  allowFileProtocol: true,
  redirectUrl: "https://pipygames.com/games/sushi-memory/",
  redirectDelay: 3000,
  /* Optional: allow every subdomain of pipygames.com. */
  allowSubdomainsOf: ["pipygames.com"],
};