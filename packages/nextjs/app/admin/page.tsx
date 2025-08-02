"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

const AdminPage = () => {
  const { address: connectedAddress } = useAccount();
  const [isOwner, setIsOwner] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // Form states
  const [newOuijaFee, setNewOuijaFee] = useState("");
  const [newMaxParticipants, setNewMaxParticipants] = useState("");
  const [newOuijaTimeout, setNewOuijaTimeout] = useState("");
  const [isUpdatingFee, setIsUpdatingFee] = useState(false);
  const [isUpdatingMaxParticipants, setIsUpdatingMaxParticipants] = useState(false);
  const [isUpdatingTimeout, setIsUpdatingTimeout] = useState(false);

  // Get contract owner
  const { data: ownerAddress } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "owner",
  });

  // Get current ouija fee
  const { data: ouijaFee, refetch: refetchOuijaFee } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaFee",
  });

  // Get current max participants
  const { data: maxParticipants, refetch: refetchMaxParticipants } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "maxParticipants",
  });

  // Get current ouija timeout
  const { data: ouijaTimeout, refetch: refetchOuijaTimeout } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaTimeout",
  });

  // Write contract hooks
  const { writeContractAsync: updateOuijaFeeAsync } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  const { writeContractAsync: updateMaxParticipantsAsync } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  const { writeContractAsync: updateOuijaTimeoutAsync } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  // Check if connected address is the owner
  useEffect(() => {
    if (connectedAddress && ownerAddress) {
      console.log("Connected address:", connectedAddress);
      console.log("Owner address:", ownerAddress);
      const isOwnerCheck = connectedAddress.toLowerCase() === ownerAddress.toLowerCase();
      console.log("Is owner check result:", isOwnerCheck);
      setIsOwner(isOwnerCheck);
      setIsLoading(false);
    } else if (connectedAddress) {
      console.log("Connected address:", connectedAddress);
      console.log("Owner address not available");
      setIsOwner(false);
      setIsLoading(false);
    }
  }, [connectedAddress, ownerAddress]);

  // Format ETH values for display
  const formatEthValue = (value: bigint | undefined) => {
    if (!value) return "0";
    return (Number(value) / 10**18).toString();
  };

  // Format seconds to days/hours
  const formatTimeValue = (seconds: bigint | undefined) => {
    if (!seconds) return "0";
    const totalSeconds = Number(seconds);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    
    return `${days} days, ${hours} hours`;
  };

  // Handle updating ouija fee
  const handleUpdateOuijaFee = async () => {
    if (!newOuijaFee) {
      notification.error("Please enter a valid fee amount");
      return;
    }

    try {
      setIsUpdatingFee(true);
      
      // Convert ETH to wei
      const feeInWei = BigInt(parseFloat(newOuijaFee) * 10**18);
      
      await updateOuijaFeeAsync({
        functionName: "updateOuijaFee",
        args: [feeInWei],
      });
      
      notification.success("Ouija fee updated successfully");
      refetchOuijaFee();
      setNewOuijaFee("");
    } catch (error) {
      console.error("Error updating ouija fee:", error);
      notification.error("Failed to update ouija fee");
    } finally {
      setIsUpdatingFee(false);
    }
  };

  // Handle updating max participants
  const handleUpdateMaxParticipants = async () => {
    if (!newMaxParticipants) {
      notification.error("Please enter a valid number of participants");
      return;
    }

    try {
      setIsUpdatingMaxParticipants(true);
      
      await updateMaxParticipantsAsync({
        functionName: "updateMaxParticipants",
        args: [BigInt(parseInt(newMaxParticipants))],
      });
      
      notification.success("Max participants updated successfully");
      refetchMaxParticipants();
      setNewMaxParticipants("");
    } catch (error) {
      console.error("Error updating max participants:", error);
      notification.error("Failed to update max participants");
    } finally {
      setIsUpdatingMaxParticipants(false);
    }
  };

  // Handle updating ouija timeout
  const handleUpdateOuijaTimeout = async () => {
    if (!newOuijaTimeout) {
      notification.error("Please enter a valid timeout in hours");
      return;
    }

    try {
      setIsUpdatingTimeout(true);
      
      // Convert hours to seconds
      const timeoutInSeconds = BigInt(parseInt(newOuijaTimeout) * 3600);
      
      await updateOuijaTimeoutAsync({
        functionName: "updateOuijaTimeout",
        args: [timeoutInSeconds],
      });
      
      notification.success("Ouija timeout updated successfully");
      refetchOuijaTimeout();
      setNewOuijaTimeout("");
    } catch (error) {
      console.error("Error updating ouija timeout:", error);
      notification.error("Failed to update ouija timeout");
    } finally {
      setIsUpdatingTimeout(false);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  // Not owner state
  if (!isOwner) {
    return (
      <div className="flex flex-col items-center pt-10">
        <div className="alert alert-error max-w-lg">
          <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Access denied. Only the contract owner can access this page.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center pt-10">
      <div className="px-5 w-full max-w-3xl">
        <h1 className="text-4xl font-bold text-center mb-2 vhs-text">Admin Panel</h1>
        <p className="text-center text-lg mb-8">Manage contract parameters</p>
        
        <div className="bg-base-100 shadow-xl rounded-box p-8 mb-8">
          <h2 className="text-2xl font-bold mb-6">Contract Parameters</h2>
          
          {/* Ouija Fee */}
          <div className="mb-8">
            <h3 className="text-xl font-bold mb-2">Ouija Board Fee</h3>
            <p className="mb-4">
              Current fee: <span className="font-bold">{formatEthValue(ouijaFee)} ETH</span>
            </p>
            
            <div className="form-control">
              <label className="label">
                <span className="label-text">New fee (in ETH)</span>
              </label>
              <div className="flex gap-2">
                <input 
                  type="number" 
                  className="input input-bordered w-full" 
                  placeholder="0.001"
                  step="0.0001"
                  min="0"
                  value={newOuijaFee}
                  onChange={(e) => setNewOuijaFee(e.target.value)}
                  disabled={isUpdatingFee}
                />
                <button 
                  className="btn btn-primary" 
                  onClick={handleUpdateOuijaFee}
                  disabled={!newOuijaFee || isUpdatingFee}
                >
                  {isUpdatingFee ? (
                    <span className="loading loading-spinner"></span>
                  ) : "Update"}
                </button>
              </div>
            </div>
          </div>
          
          {/* Max Participants */}
          <div className="mb-8">
            <h3 className="text-xl font-bold mb-2">Max Participants</h3>
            <p className="mb-4">
              Current max participants: <span className="font-bold">{maxParticipants?.toString() || "0"}</span>
            </p>
            
            <div className="form-control">
              <label className="label">
                <span className="label-text">New max participants</span>
              </label>
              <div className="flex gap-2">
                <input 
                  type="number" 
                  className="input input-bordered w-full" 
                  placeholder="10"
                  min="1"
                  value={newMaxParticipants}
                  onChange={(e) => setNewMaxParticipants(e.target.value)}
                  disabled={isUpdatingMaxParticipants}
                />
                <button 
                  className="btn btn-primary" 
                  onClick={handleUpdateMaxParticipants}
                  disabled={!newMaxParticipants || isUpdatingMaxParticipants}
                >
                  {isUpdatingMaxParticipants ? (
                    <span className="loading loading-spinner"></span>
                  ) : "Update"}
                </button>
              </div>
            </div>
          </div>
          
          {/* Ouija Timeout */}
          <div>
            <h3 className="text-xl font-bold mb-2">Ouija Board Timeout</h3>
            <p className="mb-4">
              Current timeout: <span className="font-bold">{formatTimeValue(ouijaTimeout)}</span>
            </p>
            
            <div className="form-control">
              <label className="label">
                <span className="label-text">New timeout (in hours)</span>
              </label>
              <div className="flex gap-2">
                <input 
                  type="number" 
                  className="input input-bordered w-full" 
                  placeholder="24"
                  min="1"
                  value={newOuijaTimeout}
                  onChange={(e) => setNewOuijaTimeout(e.target.value)}
                  disabled={isUpdatingTimeout}
                />
                <button 
                  className="btn btn-primary" 
                  onClick={handleUpdateOuijaTimeout}
                  disabled={!newOuijaTimeout || isUpdatingTimeout}
                >
                  {isUpdatingTimeout ? (
                    <span className="loading loading-spinner"></span>
                  ) : "Update"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPage;
