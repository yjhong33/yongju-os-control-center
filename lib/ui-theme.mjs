/** Single app appearance, applied before paint even if device storage is unavailable. */
export const DARK_THEME_BOOT = "document.documentElement.dataset.theme='dark';document.documentElement.style.colorScheme='dark';try{localStorage.removeItem('yj-theme');localStorage.removeItem('yj-theme-auto1');localStorage.removeItem('yj-sun')}catch(e){}";
