import { styled } from "@mui/material";
import { TriangleShape } from "./TriangleShape";

export const Triangle = () => {
  return (
    <TriangleHost>
      <PositionedTriangle />
    </TriangleHost>
  );
};

const TriangleHost = styled("span")``;

const PositionedTriangle = styled(TriangleShape)`
  left: 8px;
  bottom: -16px;
`;
