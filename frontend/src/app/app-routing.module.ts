import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { OnlineEditorComponent } from './online-editor/components/online-editor/online-editor.component';
import { WizzardComponent } from './online-editor/components/wizzard/wizzard.component';

// The app only contains the online editor and the wizzard.
// All other pages are part of the website (werckme.org).
const routes: Routes = [
	{ path: '', redirectTo: 'wizzard', pathMatch: 'full' },
	{ path: 'wizzard', component: WizzardComponent },
	{ path: 'editor', component: OnlineEditorComponent },
	{ path: '**', redirectTo: 'wizzard' },
];

@NgModule({
	imports: [RouterModule.forRoot(routes)],
	exports: [RouterModule]
})
export class AppRoutingModule { }
