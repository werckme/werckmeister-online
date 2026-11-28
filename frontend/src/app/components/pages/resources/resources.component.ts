import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Params } from '@angular/router';
import _ from 'lodash';
import { Subscription } from 'rxjs';
import { IResourcesInfo, ResourcesService } from 'src/app/services/resources.service';
import { songCardHtmlName } from '../../partials/resource-card/resource-card.component';

type Orders = "asc" | "desc" | undefined;
type SongOrderBy = {iteratees: ((song: IResourcesInfo) => string | number | boolean)[], orders:Orders[]};

// filter entries starting with this prefix filter by tag, all others search title and composer
const TagPrefix = '#';
const isTagFilter = (filter: string) => filter.startsWith(TagPrefix);

@Component({
    selector: 'app-resources',
    templateUrl: './resources.component.html',
    styleUrls: ['./resources.component.scss'],
    standalone: false
})
export class ResourcesComponent implements OnInit, OnDestroy {

  public songs: IResourcesInfo[] = [];
  public filteredSongs: IResourcesInfo[] = [];
  public allTags: string[] = [];
  public filters: string[] = [];
  private routerSubscription: Subscription;

  constructor(private songsService: ResourcesService, private route: ActivatedRoute, private ref: ElementRef<HTMLElement>) { }

  private isFeatured(song: IResourcesInfo): boolean {
    return song.metaData.tags.includes("featured");
  }

  private getSongOrderBy(): SongOrderBy {
    const iteratees = [song => this.isFeatured(song), song => song.metaData.title];
    const orders: Orders[] = ["desc", "asc"]
    return {iteratees, orders};
  }

  private async loadSongs() {
    const songOrderBy = this.getSongOrderBy();
    this.songs = _(await this.songsService.getResources())
      .orderBy(songOrderBy.iteratees, songOrderBy.orders)
      .value();

    this.allTags = _(this.songs)
      .map(x => x.metaData.tags)
      .flatten()
      .uniq()
      .sort()
      .value();
    this.applyFilter(this.filters);
  }

  private get tagFilters(): string[] {
    return this.filters
      .filter(isTagFilter)
      .map(x => x.substring(TagPrefix.length));
  }

  private get searchTerms(): string[] {
    return this.filters
      .filter(x => !isTagFilter(x))
      .map(x => x.trim().toLowerCase())
      .filter(x => x.length > 0);
  }

  private matchesSearchTerm(song: IResourcesInfo, term: string): boolean {
    const text = [song.metaData.title, ...(song.metaData.by || [])].join(' ').toLowerCase();
    return text.includes(term);
  }

  // the tag list opens on click, while typing it only shows up after a leading '#'
  public filterTagOption = (input: string, option: { nzLabel: string | number | null }): boolean => {
    if (!input) {
      return true;
    }
    if (!isTagFilter(input)) {
      return false;
    }
    return String(option.nzLabel).toLowerCase().includes(input.toLowerCase());
  };

  private onRouteChanged(params: Params) {
    const toArray = (x: string | string[] | undefined) => !x ? [] : Array.isArray(x) ? x : [x];
    const tags = toArray(params['tag']);
    const searchTerms = toArray(params['q']);
    if (tags.length === 0 && searchTerms.length === 0) {
      return;
    }
    this.filters = [...tags.map(x => TagPrefix + x), ...searchTerms];
    const isSongsLoaded = _.some(this.songs);
    if (!isSongsLoaded) {
      return;
    }
    this.applyFilter(this.filters);
  }

  public async ngOnInit() {
    this.loadSongs();
    this.routerSubscription = this.route.queryParams.subscribe(this.onRouteChanged.bind(this));
  }

  public ngOnDestroy(): void {
    this.routerSubscription.unsubscribe();
  }


  public addTagFilter(name: string) {
    this.filters = _(this.filters).concat([TagPrefix + name]).uniq().value();
    this.filter(this.filters);
  }

  async updateUrl(filters: string[]): Promise<void> {
    const url = new URL(window.location.pathname, window.location.origin);
    for (const filter of filters) {
      if (isTagFilter(filter)) {
        url.searchParams.append("tag", filter.substring(TagPrefix.length));
      } else {
        url.searchParams.append("q", filter);
      }
    }
    history.replaceState({}, null, url.toString());
  }

  filter(filters: string[]) {
    this.updateUrl(filters);
    this.applyFilter(filters);
  }

  private updateSongCardTagDisplayImpl() {
    const filteredClassName = 'filtered';
    const parent = this.ref.nativeElement;
    parent.querySelectorAll(`.song-card .tag.filtered`)
      .forEach(tag => tag.classList.remove(filteredClassName));    
    for(const filter of this.tagFilters) {
      parent.querySelectorAll(`.song-card .tag.${songCardHtmlName(filter)}`)
        .forEach(x => x.classList.add(filteredClassName));
    }
  }

  updateSongCardTagDisplay = _.debounce(this.updateSongCardTagDisplayImpl.bind(this), 50);

  private applyFilter(filters: string[]) {
    this.updateSongCardTagDisplay();
    const tags = this.tagFilters;
    const searchTerms = this.searchTerms;
    if (tags.length === 0 && searchTerms.length === 0) {
      this.filteredSongs = this.songs;
      return;
    }
    const songOrderBy = this.getSongOrderBy();
    this.filteredSongs = _(this.songs)
      .filter(song => tags.length === 0 || _(song.metaData.tags).intersection(tags).some())
      .filter(song => searchTerms.every(term => this.matchesSearchTerm(song, term)))
      .orderBy(songOrderBy.iteratees, songOrderBy.orders)
      .value()
      ;
  }
}
