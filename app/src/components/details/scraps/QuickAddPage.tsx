import React, { useState } from "react";
import { ScrapsJournalType } from "../../../journalTypes/ScrapsJournalType";
import { styled } from "@mui/material";
import { JournalSelector } from "../../common/JournalSelector";
import { Scrap } from "./Scrap";
import { UserRole } from "../../../serverApi/UserRole";
import { useAppContext } from "../../../AppContext";
import { getPermissionsForUser } from "../../overview/journals/useJournalPermissions";
import { ScrapType } from "../../../serverApi/IScrapEntry";
import { PageTitle } from "../../layout/pages/PageTitle";
import { Icon } from "../../common/Icon";
import { IconStyle } from "../../common/IconStyle";
import { FilterMode } from "../../layout/pages/PageContext";
import { Page } from "../../layout/pages/Page";
import PlaylistAddOutlined from "@mui/icons-material/PlaylistAddOutlined";
import { PageSection } from "../../layout/pages/PageSection";
import {
  useCanGoBack,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";

export const QuickAddPage: React.FC = () => {
  const { user } = useAppContext();

  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();

  const [journalId, setJournalId] = useState<string | undefined>(undefined);

  const searchString = useRouterState({
    select: (s): string => s.location.searchStr,
  });
  const searchParams = new URLSearchParams(searchString);

  // named as in the share_target of public/manifest.json
  const title = searchParams.get("title");
  const text = searchParams.get("text");
  const url = searchParams.get("url");

  const scrap = ScrapsJournalType.createBlank(
    true,
    journalId ?? "",
    ScrapType.Markdown,
    title ?? undefined,
    getNotes(text, url),
  );

  return (
    <Page
      documentTitle={"Quick Add"}
      title={
        <PageTitle
          title={"Quick Add"}
          icon={
            <Icon style={IconStyle.Large}>
              <PlaylistAddOutlined fontSize="small" />
            </Icon>
          }
        />
      }
      actions={[]}
      tabs={[]}
      filterMode={FilterMode.Text}
      hideActions={true}
    >
      <PageSection>
        <JournalSelector
          label={"Add to journal"}
          storageKey={"quick-add"}
          filterJournals={(journals) =>
            journals.filter((j) => {
              const permissions = getPermissionsForUser(j.permissions, user);
              return (
                permissions?.userRole === UserRole.Owner ||
                permissions?.userRole === UserRole.Writer
              );
            })
          }
          onChange={(journal) => setJournalId(journal.id ?? "")}
        />

        <ScrapContainer>
          <Scrap
            scrap={scrap}
            propsRenderStyle={"none"}
            actionsRenderStyle={"save-only"}
            onSuccess={() => navigate({ to: "/entries" })}
            isQuickAdd={true}
            hasFocus={true}
            changeTypeWithoutConfirmation={true}
            onCancelEditing={cancel}
          />
        </ScrapContainer>
      </PageSection>
    </Page>
  );

  function cancel() {
    if (canGoBack) {
      router.history.back();
      return;
    }

    // Opened by sharing or from a shortcut, so there is nothing to go back to.
    navigate({ to: "/", replace: true });
  }
};

// Many Android apps share a link as text, some as text and as URL.
function getNotes(text: string | null, url: string | null): string {
  return [text, url && text?.includes(url) ? null : url]
    .filter((i) => !!i)
    .join("\n");
}

const ScrapContainer = styled("div")`
  padding-top: ${(p) => p.theme.spacing(2)};
  margin-top: ${(p) => p.theme.spacing(2)};
  border-top: 1px solid ${(p) => p.theme.palette.background.default};
`;
