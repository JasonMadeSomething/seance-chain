"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { NextPage } from "next";
import { useAccount, usePublicClient, useWaitForTransactionReceipt } from "wagmi";
import { useScaffoldWriteContract, useScaffoldReadContract, useDeployedContractInfo } from "~~/hooks/scaffold-eth";
import { SparklesIcon } from "@heroicons/react/24/outline";
import { Address, Balance, DebugPanel } from "~~/components/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";
import { decodeEventLog } from "viem";

const OuijaBoard: NextPage = () => {
  const { address: connectedAddress } = useAccount();
  const [question, setQuestion] = useState("");
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [showFeeInfo, setShowFeeInfo] = useState(false);
  const publicClient = usePublicClient();
  
  // Get deployed contract info
  const { data: deployedContract } = useDeployedContractInfo({
    contractName: "OuijaContract",
  });

  // Fetch the ouija fee from the contract
  const { data: ouijaFee } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaFee",
  });
  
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

  const { writeContractAsync } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  const startOuija = async () => {
    try {
      setIsLoading(true);
      if (!writeContractAsync) {
        throw new Error("Contract write function not available");
      }
      
      if (!publicClient) {
        throw new Error("Public client not available");
      }
      
      if (!deployedContract?.address || !deployedContract?.abi) {
        throw new Error("Contract information not available");
      }
      
      const tx = await writeContractAsync({
        functionName: "startOuija",
        args: [question],
        value: ouijaFee || BigInt(1000000000000000), // Use contract fee or fallback to 0.001 ETH
      });
      
      // Wait for transaction to be mined
      if (!tx) {
        throw new Error("Transaction failed to send");
      }
      
      // Show notification about pending transaction
      notification.info("Transaction sent! Waiting for confirmation...");
      
      // Extract the ouija ID from the transaction receipt events
      // The OuijaStarted event contains the ouijaId as the first indexed parameter
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: tx,
      });
      
      // Find the OuijaStarted event in the logs
      let ouijaId;
      if (receipt && receipt.logs) {
        // Look for the OuijaStarted event
        for (const log of receipt.logs) {
          try {
            // Try to decode the log as an OuijaStarted event
            const event = decodeEventLog({
              abi: deployedContract.abi,
              data: log.data,
              topics: log.topics,
            });
            
            // Check if this is the OuijaStarted event
            if (event.eventName === 'OuijaStarted') {
              // The ouijaId is the first argument in the event
              ouijaId = Number(event.args.ouijaId);
              console.log("Extracted ouijaId from event:", ouijaId);
              break;
            }
          } catch (e) {
            // Skip logs that can't be decoded as this event
            continue;
          }
        }
      }
      
      // If we couldn't find the event, use a fallback approach
      if (ouijaId === undefined) {
        console.warn("Could not extract ouijaId from events, using fallback approach");
        notification.info("Retrieving your new Ouija board session...");
        
        // Get the current ouija counter as fallback
        const counter = await publicClient.readContract({
          address: deployedContract.address,
          abi: deployedContract.abi,
          functionName: "ouijaCounter",
        }) as bigint;
        
        // The new ouija ID should be counter - 1 (since counter is incremented after creation)
        ouijaId = Number(counter) - 1;
        console.log("Using fallback ouijaId from counter:", ouijaId);
      }
      
      // Navigate to the ritual page
      router.push(`/games/ouija/ritual/${ouijaId}`);
      setIsLoading(false);
    } catch (error: unknown) {
      console.error("Error starting Ouija board session:", error);
      notification.error("Failed to start Ouija board session");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center flex-col grow pt-10">
      <div className="px-5 w-full max-w-3xl">
        <h1 className="text-center">
          <span className="block text-4xl font-bold vhs-text">Ouija Board</span>
        </h1>
        <p className="text-center text-lg mt-4 mb-8">
          Collaborate with other players to contact the spirits and receive mysterious messages from beyond.
        </p>
        
        <div className="flex flex-col items-center mb-8">
          {connectedAddress ? (
            <div className="flex justify-center items-center space-x-2 flex-col mb-4">
              <p className="font-medium">Connected as:</p>
              <Address address={connectedAddress} />
              <Balance address={connectedAddress} />
            </div>
          ) : null}
          
          {/* Debug panel - only visible to contract owner */}
          <DebugPanel
            title="Debug Info"
            buttonText="Debug Info"
            regularUserContent={
              <div className="mt-4">
                <p className="text-center text-lg">
                  Starting an Ouija board session requires a fee of <strong>{ouijaFee ? (Number(ouijaFee) / 10**18).toFixed(4) : "..."} ETH</strong>
                </p>
              </div>
            }
          >
            <p>Contract Address: {deployedContract?.address || 'undefined'}</p>
            <p>Fee: {ouijaFee ? (Number(ouijaFee) / 10**18).toFixed(8) : 'undefined'} ETH</p>
            <p>Owner: {ownerAddress || 'undefined'}</p>
            <p>Connected Address: {connectedAddress || 'not connected'}</p>
            <p>Is Owner: {isOwner ? 'Yes' : 'No'}</p>
          </DebugPanel>
        </div>

        <div className="bg-base-100 shadow-xl rounded-box p-8 w-full">
          <h1 className="text-4xl font-bold mb-8 vhs-effect">Ouija Board</h1>
          <h2 className="text-2xl font-bold mb-6 text-center">Start a New Session</h2>
          
          <div className="form-control w-full">
            <p className="mb-4">
              Begin a new Ouija board session by asking a question to the spirits. The spirits will respond through the collective unconscious of the participants.
            </p>
            <label className="label">
              <span className="label-text text-lg">Ask a question to the spirits</span>
            </label>
            <textarea 
              className="textarea textarea-bordered h-24 w-full text-lg" 
              placeholder="What would you like to ask the spirits?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={!connectedAddress || isLoading}
            />
            <label className="label">
              <span className="label-text-alt">
                {ouijaFee !== undefined ? 
                  `Fee: ${(Number(ouijaFee) / 10**18).toFixed(4)} ETH` : 
                  <span className="loading loading-spinner loading-xs mr-2"></span>
                }
              </span>
            </label>
          </div>
          
          <div className="mt-6 flex justify-center">
            <button 
              className="btn btn-primary btn-lg gap-2" 
              onClick={startOuija}
              disabled={!question.trim() || isLoading}
            >
              {isLoading ? (
                <span className="loading loading-spinner"></span>
              ) : (
                <SparklesIcon className="h-6 w-6" />
              )}
              Start Ouija Board Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OuijaBoard;
