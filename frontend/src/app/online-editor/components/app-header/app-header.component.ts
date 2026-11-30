import { Component, EventEmitter, Input, Output } from '@angular/core';
import { environment } from 'src/environments/environment';

const websiteUrl = environment.websiteUrl.replace(/\/+$/, '');

export type AppHeaderMode = 'editor' | 'wizzard';

/**
 * The header shared by the editor and the wizzard.
 *
 * The editor projects its own player (`[wmPlayControl]`) and position display
 * (`[wmTransport]`) into the header. The wizzard builds its sheet before
 * playing, so it gets a play/stop button that emits `play`/`stop`.
 * MIDI, Project, Save and the position display are disabled in the wizzard.
 */
@Component({
	selector: 'wm-app-header',
	templateUrl: './app-header.component.html',
	styleUrls: ['./app-header.component.scss'],
	standalone: false
})
export class AppHeaderComponent {
	@Input() mode: AppHeaderMode = 'editor';
	/** marks the save button with '*' */
	@Input() dirty = false;
	/** wizzard only: shows stop instead of play */
	@Input() isPlaying = false;
	@Output() downloadMidi = new EventEmitter<void>();
	@Output() downloadProject = new EventEmitter<void>();
	@Output() save = new EventEmitter<void>();
	@Output() play = new EventEmitter<void>();
	@Output() stop = new EventEmitter<void>();

	/** links back to the website (environment.websiteUrl) */
	readonly mainPageUrl = `${websiteUrl}/werckmeister`;
	readonly showcaseUrl = `${websiteUrl}/werckmeister/showcase`;

	get isEditor(): boolean {
		return this.mode === 'editor';
	}
}
