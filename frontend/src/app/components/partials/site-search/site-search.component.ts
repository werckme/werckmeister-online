import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { Router } from '@angular/router';

// Site search based on pagefind (https://pagefind.app).
// The index is built by buildSearchIndex.mjs into assets/pagefind.
// The pagefind UI script is loaded on first use.

declare global {
  interface Window {
    PagefindUI?: new (options: Record<string, unknown>) => unknown;
  }
}

const bundlePath = new URL('assets/pagefind/', document.baseURI).pathname;
// result urls are site routes (/manual#...), not relative to the bundle location
const baseUrl = new URL('.', document.baseURI).pathname;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`failed to load ${src}`));
    document.head.appendChild(script);
  });
}

function loadStylesheet(href: string) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

@Component({
  selector: 'app-site-search',
  templateUrl: './site-search.component.html',
  styleUrls: ['./site-search.component.scss'],
  standalone: false
})
export class SiteSearchComponent {
  public isOpen = false;
  public loadFailed = false;
  private isInitialized = false;

  @ViewChild('searchContainer', { static: true })
  private searchContainer: ElementRef<HTMLElement>;

  constructor(private router: Router, private host: ElementRef<HTMLElement>) { }

  public async toggle() {
    this.isOpen = !this.isOpen;
    if (this.isOpen) {
      await this.init();
      this.focusInput();
    }
  }

  public close() {
    this.isOpen = false;
  }

  private async init() {
    if (this.isInitialized) {
      return;
    }
    this.isInitialized = true;
    try {
      loadStylesheet(`${bundlePath}pagefind-ui.css`);
      await loadScript(`${bundlePath}pagefind-ui.js`);
      new window.PagefindUI({
        element: this.searchContainer.nativeElement,
        bundlePath,
        baseUrl,
        showSubResults: true,
        showImages: false,
      });
    } catch (ex) {
      console.error(ex);
      this.loadFailed = true;
      this.isInitialized = false;
    }
  }

  private focusInput() {
    setTimeout(() => this.searchContainer.nativeElement.querySelector('input')?.focus());
  }

  // result links are site routes: navigate inside the app instead of reloading the page
  public onResultClick(event: MouseEvent) {
    const link = (event.target as HTMLElement).closest('a');
    const href = link?.getAttribute('href');
    if (!href || !href.startsWith('/') || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    this.close();
    this.router.navigateByUrl(href);
  }

  @HostListener('document:keydown.escape')
  public onEscape() {
    this.close();
  }

  @HostListener('document:click', ['$event'])
  public onDocumentClick(event: MouseEvent) {
    if (this.isOpen && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }
}
