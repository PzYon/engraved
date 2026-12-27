import React, { useCallback, useMemo, useRef, useState } from "react";
import { ActionFactory } from "../../../common/actions/ActionFactory";
import { ScrapBody } from "../ScrapBody";
import { useAppContext } from "../../../../AppContext";
import { useScrapContext } from "../ScrapContext";
import { RichTextEditor } from "../../../common/RichTextEditor";
import { Markdown } from "./Markdown";
import { IAction } from "../../../common/actions/IAction";
import {
  getReferencedFileIds,
  resolveFileUrls,
  toStoredMarkdown,
} from "../../../../fileStorage/fileReferences";
import { useFileUrls } from "../../../../fileStorage/useFileUrls";
import { useUploadFile } from "../../../../fileStorage/useUploadFile";
import { PlaceImageContext } from "./PlaceImageContext";
import { IEditorImage } from "../../../common/IRichTextEditorProps";
import { getUploadFailedAlert } from "../../../../fileStorage/getUploadFailedAlert";

export const ScrapMarkdown: React.FC<{ editModeActions?: IAction[] }> = ({
  editModeActions = [],
}) => {
  const { setAppAlert } = useAppContext();

  const {
    notes,
    title,
    setNotes,
    isEditMode,
    editorKey,
    files,
    addFile,
    journal,
  } = useScrapContext();

  const upload = useUploadFile();

  // Stored markdown places images by file id; a URL for one is signed, expires, and so cannot be
  // stored. Resolving here rather than inside the renderer keeps that concern out of a component
  // that is also used for titles and list items, where images cannot occur.
  const referencedFileIds = useMemo(
    () => getReferencedFileIds(notes ?? ""),
    [notes],
  );

  const fileUrls = useFileUrls(referencedFileIds);

  const notesToRender = useMemo(
    () => resolveFileUrls(notes ?? "", fileUrls),
    [notes, fileUrls],
  );

  // Held in a ref rather than passed down: the editor only exists in edit mode, and the file chips
  // that call this are rendered by ScrapBody, below it. Kept identity-stable so that handing it to
  // the editor does not re-run on every keystroke.
  const insertImage = useRef<((image: IEditorImage) => void) | null>(null);

  const placeImage = useCallback(
    (image: IEditorImage) => insertImage.current?.(image),
    [],
  );

  // An inline image is an ordinary file that the markdown additionally places somewhere, so it goes
  // on the entry exactly like one added from the footer. Nothing marks it as inline: where it is
  // rendered is the markdown's business, and a second flag would be free to drift out of sync.
  async function insertImages(imageFiles: File[]) {
    const sources: { src: string; alt: string }[] = [];
    // Quick add renders a scrap before a journal has been chosen.
    const journalId = journal?.id ?? "";

    for (const imageFile of imageFiles) {
      try {
        const uploaded = await upload(journalId, imageFile);

        addFile(uploaded.file);

        // The signed URL, not the reference: the editor has to show the image. It is turned back
        // into a reference by setValue below, before anything is saved.
        sources.push({ src: uploaded.readUrl, alt: uploaded.file.fileName });
      } catch (error) {
        setAppAlert(getUploadFailedAlert(imageFile, error));
      }
    }

    return sources;
  }

  const [images] = useState(() => ({
    onDropped: (imageFiles: File[]) => insertImages(imageFiles),
    setInsert: (insert: (image: IEditorImage) => void) =>
      (insertImage.current = insert),
  }));

  return (
    <PlaceImageContext.Provider value={isEditMode ? placeImage : undefined}>
      <ScrapBody
        actions={
          notes?.trim()
            ? [ActionFactory.copyValueToClipboard(notes, setAppAlert)]
            : []
        }
      >
        {isEditMode ? (
          <div style={{ marginTop: "10px" }}>
            <RichTextEditor
              key={editorKey}
              initialValue={notesToRender}
              // The editor hands back what it is showing, which is resolved URLs. Turning them back
              // into references here is what keeps a signature out of the saved scrap - it would
              // render for an hour and then break, on content already stored.
              setValue={(value) =>
                setNotes(
                  toStoredMarkdown(
                    value,
                    files.map((f) => f.id),
                  ),
                )
              }
              autoFocus={!!title}
              showFormattingOptions={true}
              editModeActions={[...editModeActions]}
              images={images}
            />
          </div>
        ) : (
          <Markdown value={notesToRender} />
        )}
      </ScrapBody>
    </PlaceImageContext.Provider>
  );
};
