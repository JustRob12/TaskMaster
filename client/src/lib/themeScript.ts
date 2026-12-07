export const THEME_STORAGE_KEY = "tm-theme";

/**
 * Runs before the page paints (inlined in <head>) so the saved theme is applied
 * without a light-mode flash. Falls back to the device's light/dark setting.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}if(t==="dark")document.documentElement.classList.add("dark")}catch(e){}})();`;
