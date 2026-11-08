import type {KeyboardEvent} from 'react';
/** WAI-ARIA radio arrow behavior for the existing button-based segmented controls. */
export function radioKeys(event:KeyboardEvent<HTMLElement>) {
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
 const radios=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="radio"]:not(:disabled)'));
 const current=radios.indexOf(document.activeElement as HTMLButtonElement);if(current<0||!radios.length)return;
 event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?radios.length-1:(current+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+radios.length)%radios.length;
 radios[next].focus();radios[next].click();
}
