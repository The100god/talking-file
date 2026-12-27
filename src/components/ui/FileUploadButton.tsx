"use client";

import styled from "styled-components";

interface FileUploadButtonProps {
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  accept?: string;
}

export const FileUploadButton = ({
  onFileChange,
  accept = ".pdf,.docx,.png,.jpg,.jpeg,.txt,.md",
}: FileUploadButtonProps) => {
  return (
    <StyledWrapper>
      <div className="container w-fit mx-auto">
        <div className="folder" aria-hidden="true">
          <div className="top" />
          <div className="bottom" />
        </div>
        <label className="custom-file-upload">
          <input
            className="title"
            type="file"
            onChange={(e) => {
              onFileChange(e);
              // Reset input so choosing the same file again fires onChange
              e.target.value = "";
            }}
            accept={accept}
            aria-label="Choose a document file to read aloud"
          />
          Choose a file
        </label>
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  .container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: linear-gradient(135deg, #6dd5ed, #2193b0);
    border-radius: 15px;
    box-shadow: 0 15px 30px rgba(0, 0, 0, 0.2);
  }

  .folder {
    position: relative;
    animation: float 2.5s infinite ease-in-out;
    transition: transform 0.3s ease;
  }

  .folder:hover {
    transform: scale(1.05);
  }

  .folder .top {
    background: linear-gradient(135deg, #ff9a56, #ff6f56);
    width: 80px;
    height: 20px;
    border-radius: 12px 12px 0 0;
    box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
    position: relative;
    z-index: 2;
  }

  .folder .bottom {
    background: linear-gradient(135deg, #ffe563, #ffc663);
    width: 120px;
    height: 80px;
    box-shadow: 0 15px 30px rgba(0, 0, 0, 0.3);
    border-radius: 0 10px 10px 10px;
    position: relative;
    top: -10px;
  }

  .custom-file-upload {
    font-size: 1.05em;
    font-weight: 600;
    color: #ffffff;
    text-align: center;
    margin-top: 20px;
    padding: 13px 24px;
    background: rgba(255, 255, 255, 0.24);
    border: 1px solid rgba(255, 255, 255, 0.35);
    border-radius: 10px;
    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
    cursor: pointer;
    transition: background 0.2s ease, transform 0.2s ease;
    display: inline-block;
    width: 220px;
  }

  .custom-file-upload:hover {
    background: rgba(255, 255, 255, 0.38);
  }

  .custom-file-upload:focus-within {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
  }

  .custom-file-upload input[type="file"] {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }

  @keyframes float {
    0% {
      transform: translateY(0px);
    }
    50% {
      transform: translateY(-16px);
    }
    100% {
      transform: translateY(0px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .folder {
      animation: none;
    }
  }
`;
