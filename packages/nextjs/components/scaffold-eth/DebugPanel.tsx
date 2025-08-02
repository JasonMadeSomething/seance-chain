"use client";

import { useState, useEffect, ReactNode } from "react";
import { useAccount } from "wagmi";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

interface DebugPanelProps {
  title?: string;
  buttonText?: string;
  regularUserContent?: ReactNode;
  children: ReactNode;
}

/**
 * A reusable debug panel component that is only visible to the contract owner
 * and can be collapsed/expanded.
 */
export const DebugPanel = ({
  title = "Debug Info",
  buttonText = "Debug Info",
  regularUserContent,
  children,
}: DebugPanelProps) => {
  const { address: connectedAddress } = useAccount();
  const [isOwner, setIsOwner] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);
  
  // Get contract owner
  const { data: ownerAddress } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "owner",
  });
  
  // Check if connected address is the owner
  useEffect(() => {
    if (connectedAddress && ownerAddress) {
      setIsOwner(connectedAddress.toLowerCase() === ownerAddress.toLowerCase());
    } else {
      setIsOwner(false);
    }
  }, [connectedAddress, ownerAddress]);
  
  // Toggle debug info visibility
  const toggleDebugInfo = () => {
    setShowDebugInfo(!showDebugInfo);
  };
  
  // If not owner and there's regular user content, show that
  if (!isOwner && regularUserContent) {
    return <>{regularUserContent}</>;
  }
  
  // If not owner and no regular user content, show nothing
  if (!isOwner) {
    return null;
  }
  
  // For owner, show collapsible debug panel
  return (
    <div className="mt-4">
      <button 
        onClick={toggleDebugInfo}
        className="btn btn-sm btn-outline mb-2"
      >
        {showDebugInfo ? `Hide ${buttonText}` : `Show ${buttonText}`}
      </button>
      
      {showDebugInfo && (
        <div className="alert alert-info shadow-lg">
          <div>
            <h3 className="font-bold">{title}</h3>
            {children}
          </div>
        </div>
      )}
      
      {!showDebugInfo && regularUserContent}
    </div>
  );
};
