import { BrowserModule } from '@angular/platform-browser';
import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { DecimalPipe, registerLocaleData } from '@angular/common';
import en from '@angular/common/locales/en';
import { NZ_I18N, en_US } from 'ng-zorro-antd/i18n';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { OnlineEditorModule } from './online-editor/online-editor.module';

registerLocaleData(en);

@NgModule({
	declarations: [AppComponent],
	bootstrap: [AppComponent],
	schemas: [CUSTOM_ELEMENTS_SCHEMA],
	imports: [
		BrowserModule,
		BrowserAnimationsModule,
		AppRoutingModule,
		OnlineEditorModule,
	],
	providers: [
		{ provide: NZ_I18N, useValue: en_US },
		DecimalPipe,
		provideHttpClient(withInterceptorsFromDi())
	]
})
export class AppModule { }
