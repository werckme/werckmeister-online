import { inject, NgZone, ViewContainerRef } from "@angular/core";
import { NzNotificationService } from "ng-zorro-antd/notification";

export interface IEditorElement extends HTMLElement {
    setScriptText(text: string);
    clearHistory();
    getScriptText(): string;
    isClean(): boolean;
    markClean();
    update();
    setFilename(name: string);
}

export enum PlayerState {
    Stopped,
    Preparing,
    Playing
};

export interface IWorkspaceElement extends HTMLElement {
    registerEditor(editor: Element);
    unregisterEditor(editor: Element);
    isClean(): boolean;
    markClean();
    play(): Promise<void>;
    stop(): Promise<void>;
    getPlayerImpl(): any;
    onError: (error) => void;
    onCompiled: (document) => void;
    onStateChanged: (old: PlayerState, new_: PlayerState) => void;
    beginQuarters: number;
    addFile(path: string, data: string): Promise<void>;
    removeFile(path: string): Promise<void>;
}

export interface ICompilerError {
    sourceId: number;
    positionBegin: number;
    sourceFile: string;
    errorMessage: string;
}

export abstract class AWorkspacePlayerComponent {
    public playerState: PlayerState = PlayerState.Stopped;
    private _playerPrepareProgressPercent: number | null = null;
    protected initialProgressPercent = 5;
    public abstract workspaceEl: ViewContainerRef;
    // the workspace web component calls back outside of angular's zone
    // (player/audio events), so the callbacks are run inside it to update the view
    private ngZone = inject(NgZone);

    public get isPlaying(): boolean {
        return this.playerState !== PlayerState.Stopped;
    }

    constructor(protected notification: NzNotificationService) {

    }
    public get playerPrepareProgressPercent(): number {
        if (this._playerPrepareProgressPercent === null) {
            return null;
        }
        return Math.max(this.initialProgressPercent, this._playerPrepareProgressPercent);
    }

    get workspaceComponent(): IWorkspaceElement | null {
        if (!this.workspaceEl) {
            return null;
        }
        return this.workspaceEl.element.nativeElement as IWorkspaceElement;
    }

    protected onCompilerError(error: ICompilerError) {}
    protected onWerckCompiled(document: any) {}
    protected onPlayerStateChanged(old: PlayerState, new_: PlayerState) {
        if (old == new_) {
            return;
        }
        if (new_ === PlayerState.Preparing) {
            this._playerPrepareProgressPercent = this.initialProgressPercent;
        }
        if (new_ === PlayerState.Playing) {
            this._playerPrepareProgressPercent = null;
        }
        if (new_ === PlayerState.Stopped) {
            this._playerPrepareProgressPercent = null;
        }
        this.playerState = new_;
    }

    protected initWorkspace() {
        const inZone = <T extends unknown[]>(callback: (...args: T) => void) =>
            (...args: T) => this.ngZone.run(() => callback.apply(this, args));
        this.workspaceComponent.onError = inZone(this.onCompilerError);
        this.workspaceComponent.onCompiled = inZone(this.onWerckCompiled);
        this.workspaceComponent.onStateChanged = inZone(this.onPlayerStateChanged);
        let numberOfTasks = 0;
        this.workspaceComponent.getPlayerImpl().playerTaskVisitor = {
            newTasks: inZone((tasks: unknown[]) => {
                numberOfTasks = tasks.length;
                this._playerPrepareProgressPercent = 0;
            }),
            done: inZone((task: unknown) => {
                const progress = 100 / (numberOfTasks || 1);
                this._playerPrepareProgressPercent += progress;
            }),
            message: inZone((text: string, title?: string) => {
                this.notification.info(title || "", text)
            })
        };
    }

}