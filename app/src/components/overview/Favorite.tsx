import React from "react";
import { useAppContext } from "../../AppContext";
import { ActionIconButton } from "../common/actions/ActionIconButton";
import Star from "@mui/icons-material/Star";
import { useSetFavoriteMutation } from "../../serverApi/reactQuery/mutations/useSetFavoriteMutation";
import { styled } from "@mui/material";
import StarBorder from "@mui/icons-material/StarBorder";

export const Favorite: React.FC<{ journalId: string }> = ({ journalId }) => {
  const { user } = useAppContext();

  const { mutate } = useSetFavoriteMutation(journalId);

  const isFavorite = (user.favoriteJournalIds ?? []).includes(journalId);

  return (
    <ButtonContainer>
      <ActionIconButton
        action={{
          icon: isFavorite ? (
            <Star fontSize="small" />
          ) : (
            <StarBorder fontSize="small" />
          ),
          label: isFavorite ? "Remove from favorites" : "Add to favorites",
          key: isFavorite ? "unlike" : "like",
          onClick: () => mutate({ isFavorite: !isFavorite }),
        }}
      />
    </ButtonContainer>
  );
};

const ButtonContainer = styled("span")`
  button.MuiButtonBase-root {
    padding: 0;
  }
`;
