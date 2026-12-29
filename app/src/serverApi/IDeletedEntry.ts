import { IEntry } from "./IEntry";
import { ScrapType } from "./IScrapEntry";

// Entries of scraps journals and log books, only the former have a type.
export interface IDeletedEntry {
  id: string;
  entry: IEntry & { title?: string; scrapType?: ScrapType };
  journalName: string;
  deletedOn: string;
}
