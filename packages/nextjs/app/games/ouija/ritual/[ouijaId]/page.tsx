"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, usePublicClient, useChainId } from "wagmi";
import { Address } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";
import { UserPlusIcon, PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { SparklesIcon } from "@heroicons/react/24/solid";
import type { NextPage } from "next";
import { ReadContractErrorType } from "viem";
import { useDeployedContractInfo } from "~~/hooks/scaffold-eth";

interface OuijaDetails {
  question: string;
  initiator: string;
  participantCount: bigint;
  fragmentCount: bigint;
  finalized: boolean;
  startTime: bigint;
}

const RitualPage: NextPage = () => {
  const { ouijaId } = useParams();
  const router = useRouter();
  const { address: connectedAddress } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  
  // Get deployed contract info
  const { data: deployedContract } = useDeployedContractInfo({
    contractName: "OuijaContract",
  });
  const [fragment, setFragment] = useState("");
  const [hasJoined, setHasJoined] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [ouijaNotFound, setOuijaNotFound] = useState(false);
  const [shouldRedirect, setShouldRedirect] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [submittedFragments, setSubmittedFragments] = useState<string[]>([]);

  // Parse ouijaId to bigint with validation
  const ouijaIdBigInt = (() => {
    try {
      // Make sure ouijaId is a valid number string before converting to BigInt
      if (!ouijaId || !/^\d+$/.test(ouijaId as string)) {
        console.warn(`Invalid ouijaId format: ${ouijaId}, redirecting to games list`);
        // Instead of defaulting to 0, we'll set a flag to redirect
        setTimeout(() => {
          router.push('/games/ouija/my-boards');
        }, 0);
        return BigInt(0);
      }
      return BigInt(ouijaId as string);
    } catch (error) {
      console.error("Error converting ouijaId to BigInt:", error);
      // Instead of defaulting to 0, we'll set a flag to redirect
      setTimeout(() => {
        router.push('/games/ouija/my-boards');
      }, 0);
      return BigInt(0);
    }
  })();

  // Get ouija details
  const { data: ouijaDetailsRaw, isLoading: isLoadingDetails, refetch: refetchDetails, error: ouijaDetailsError } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "getOuijaDetails",
    args: [ouijaIdBigInt],
  });

  // Check if user has joined
  const { data: userHasJoined, isLoading: isLoadingJoinStatus, refetch: refetchJoinStatus } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "hasJoinedOuija",
    args: [ouijaIdBigInt, connectedAddress],
  });

  // Check if user has submitted a fragment
  const { data: userHasSubmitted, isLoading: isLoadingSubmitStatus, refetch: refetchSubmitStatus } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "hasSubmittedFragment",
    args: [ouijaIdBigInt, connectedAddress],
  });

  // Get ouija fee
  const { data: ouijaFee } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaFee",
  });

  // Join ouija write contract
  const { writeContractAsync: joinOuija, isPending: isJoining } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  // Submit fragment write contract
  const { writeContractAsync: submitFragment, isPending: isSubmitting } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  // Finalize ouija write contract
  const { writeContractAsync: finalizeOuija, isPending: isFinalizing } = useScaffoldWriteContract({
    contractName: "OuijaContract",
  });

  // Format ouija details
  const ouijaDetails: OuijaDetails | undefined = ouijaDetailsRaw
    ? {
        question: ouijaDetailsRaw[0] as string,
        initiator: ouijaDetailsRaw[1] as string,
        participantCount: ouijaDetailsRaw[2] as bigint,
        fragmentCount: ouijaDetailsRaw[3] as bigint,
        finalized: ouijaDetailsRaw[4] as boolean,
        startTime: ouijaDetailsRaw[5] as bigint,
      }
    : undefined;

  // Check if ouija is finalized and redirect if needed
  useEffect(() => {
    if (ouijaDetails?.finalized && !shouldRedirect) {
      setShouldRedirect(true);
      router.push(`/games/ouija/finalized/${ouijaId}`);
    }
  }, [ouijaDetails, ouijaId, router, shouldRedirect]);

  // Update local state based on contract data
  useEffect(() => {
    if (userHasJoined !== undefined) {
      setHasJoined(userHasJoined);
    }
    if (userHasSubmitted !== undefined) {
      setHasSubmitted(userHasSubmitted);
    }
  }, [userHasJoined, userHasSubmitted]);

  // Handle errors and loading state
  useEffect(() => {
    if (ouijaDetailsError) {
      const error = ouijaDetailsError as ReadContractErrorType;
      if (error.message?.includes("Ouija session does not exist")) {
        setOuijaNotFound(true);
      }
    }
    
    if (!isLoadingDetails && !isLoadingJoinStatus && !isLoadingSubmitStatus) {
      setIsLoading(false);
    }
  }, [ouijaDetailsError, isLoadingDetails, isLoadingJoinStatus, isLoadingSubmitStatus]);

  // Fetch all submitted fragments at once using getFragments

  // Fetch submitted fragments
  const fetchSubmittedFragments = async () => {
    if (!ouijaIdBigInt || !deployedContract || !publicClient) {
      console.log("Cannot fetch fragments - missing prerequisites:", {
        hasOuijaId: !!ouijaIdBigInt,
        hasContract: !!deployedContract,
        hasClient: !!publicClient
      });
      return;
    }
    
    try {
      console.log(`Fetching fragments for ouija ID: ${ouijaIdBigInt}`);
      // Use the getFragments function to get all fragments at once
      const fragments = await publicClient.readContract({
        address: deployedContract.address,
        abi: deployedContract.abi,
        functionName: "getFragments",
        args: [ouijaIdBigInt],
      }) as string[];
      
      console.log(`Retrieved ${fragments.length} fragments for ouija ID: ${ouijaIdBigInt}`);
      setSubmittedFragments(fragments);
    } catch (error: unknown) {
      console.error("Error fetching fragments:", error);
      // Set empty array to avoid undefined errors in the UI
      setSubmittedFragments([]);
    }
  };

  // Update fragments when ouija details change or when component mounts
  useEffect(() => {
    // Fetch fragments if we have a valid ouijaId, even if we don't have details yet
    // This ensures fragments are loaded even if there's an issue with ouijaDetails
    if (ouijaIdBigInt !== undefined && deployedContract && publicClient) {
      fetchSubmittedFragments();
    }
  }, [ouijaIdBigInt, deployedContract, publicClient, ouijaDetails?.fragmentCount]);

  // Handle join ouija
  const handleJoinOuija = async () => {
    try {
      await joinOuija({
        functionName: "joinOuija",
        args: [ouijaIdBigInt],
        value: ouijaFee
      });
      notification.success("Successfully joined the ouija board session!");
      await refetchJoinStatus();
      await refetchDetails();
    } catch (error: unknown) {
      console.error("Error joining ouija:", error);
      notification.error("Failed to join the ouija board session");
    }
  };

  // Handle submit fragment
  const handleSubmitFragment = async () => {
    if (!fragment.trim()) {
      notification.warning("Please enter a message fragment");
      return;
    }

    try {
      // Make sure we have the fee
      if (!ouijaFee) {
        notification.warning("Fee information not available. Please try again.");
        return;
      }

      await submitFragment({
        functionName: "submitMessageFragment",
        args: [ouijaIdBigInt, fragment],
        value: ouijaFee // Include the fee in the transaction
      });
      notification.success("Successfully submitted your message fragment!");
      setFragment("");
      await refetchSubmitStatus();
      await refetchDetails();
      await fetchSubmittedFragments();
    } catch (error: unknown) {
      console.error("Error submitting fragment:", error);
      notification.error("Failed to submit your message fragment");
    }
  };

  // Handle finalize ouija
  const handleFinalizeOuija = async () => {
    try {
      await finalizeOuija({
        functionName: "finalizeOuija",
        args: [ouijaIdBigInt]
      });
      notification.success("Successfully finalized the ouija board session!");
      router.push(`/games/ouija/finalized/${ouijaId}`);
    } catch (error: unknown) {
      console.error("Error finalizing ouija:", error);
      notification.error("Failed to finalize the ouija board session");
    }
  };

  // Calculate time remaining until auto-finalization
  const calculateTimeRemaining = () => {
    if (!ouijaDetails) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    
    const startTime = Number(ouijaDetails.startTime) * 1000;
    const timeout = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
    const endTime = startTime + timeout;
    const now = Date.now();
    const remaining = Math.max(0, endTime - now);
    
    const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
    const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
    const seconds = Math.floor((remaining % (60 * 1000)) / 1000);
    
    return { days, hours, minutes, seconds };
  };

  const [timeRemaining, setTimeRemaining] = useState(calculateTimeRemaining());

  // Update countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining(calculateTimeRemaining());
    }, 1000);
    
    return () => clearInterval(timer);
  }, [ouijaDetails]);

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  // Show not found state
  if (ouijaNotFound) {
    return (
      <div className="container mx-auto p-4 max-w-5xl">
        <div className="alert alert-error">
          <div>
            <span>Ouija board session not found. This session may not exist.</span>
          </div>
        </div>
        <div className="mt-4">
          <button className="btn btn-primary" onClick={() => router.push("/my-ouija")}>
            Back to My Ouija Boards
          </button>
        </div>
      </div>
    );
  }

  // Show ouija details
  return (
    <div className="container mx-auto p-4 max-w-5xl">
      <div className="card bg-base-200 shadow-xl mb-8">
        <div className="card-body">
          <h1 className="card-title text-3xl font-bold vhs-effect">Ouija Board Session</h1>
          
          {ouijaDetails && (
            <div className="space-y-4 mt-4">
              <div className="text-2xl font-semibold text-primary">{ouijaDetails.question}</div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="font-semibold">Initiator:</p>
                  <Address address={ouijaDetails.initiator} />
                </div>
                
                <div>
                  <p className="font-semibold">Started:</p>
                  <p>{new Date(Number(ouijaDetails.startTime) * 1000).toLocaleString()}</p>
                </div>
                
                <div>
                  <p className="font-semibold">Participants:</p>
                  <p>{ouijaDetails.participantCount.toString()} / 5</p>
                </div>
                
                <div>
                  <p className="font-semibold">Fragments Submitted:</p>
                  <p>{ouijaDetails.fragmentCount.toString()} / {ouijaDetails.participantCount.toString()}</p>
                </div>
              </div>
              
              <div className="alert alert-info">
                <div>
                  <p className="font-semibold">Time until auto-finalization:</p>
                  <p>
                    {timeRemaining.days} days, {timeRemaining.hours} hours, {timeRemaining.minutes} minutes, {timeRemaining.seconds} seconds
                  </p>
                </div>
              </div>
              
              {/* Submitted fragments section */}
              {submittedFragments.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-xl font-semibold mb-2">Submitted Fragments:</h3>
                  <div className="bg-base-300 p-4 rounded-lg">
                    <ul className="list-disc list-inside space-y-2">
                      {submittedFragments.map((fragment, index) => (
                        <li key={index} className="italic">"{fragment}"</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              
              {/* Actions section */}
              <div className="divider"></div>
              
              {!hasJoined ? (
                <div className="flex flex-col items-center">
                  <p className="mb-4 text-center">
                    Join this ouija board session to contribute a message fragment.
                    <br />
                    <span className="text-sm opacity-70">
                      Joining requires a fee of {ouijaFee ? (Number(ouijaFee) / 10**18).toFixed(4) : "..."} ETH
                    </span>
                  </p>
                  <button
                    className="btn btn-primary btn-lg gap-2"
                    onClick={handleJoinOuija}
                    disabled={isJoining}
                  >
                    {isJoining ? (
                      <span className="loading loading-spinner"></span>
                    ) : (
                      <UserPlusIcon className="h-6 w-6" />
                    )}
                    Join Ouija Board
                  </button>
                </div>
              ) : !hasSubmitted ? (
                <div className="flex flex-col items-center">
                  <p className="mb-4 text-center">
                    You've joined this ouija board session. Submit your message fragment.
                  </p>
                  <div className="form-control w-full max-w-md mb-4">
                    <label className="label">
                      <span className="label-text">Your message fragment:</span>
                    </label>
                    <textarea
                      className="textarea textarea-bordered h-24"
                      placeholder="Enter your message fragment..."
                      value={fragment}
                      onChange={(e) => setFragment(e.target.value)}
                    ></textarea>
                  </div>
                  <button
                    className="btn btn-primary btn-lg gap-2"
                    onClick={handleSubmitFragment}
                    disabled={isSubmitting || !fragment.trim()}
                  >
                    {isSubmitting ? (
                      <span className="loading loading-spinner"></span>
                    ) : (
                      <PaperAirplaneIcon className="h-6 w-6" />
                    )}
                    Submit Fragment
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="alert alert-success mb-4">
                    <div>
                      <span>You've submitted your message fragment. Waiting for other participants...</span>
                    </div>
                  </div>
                  
                  {ouijaDetails.fragmentCount === ouijaDetails.participantCount && ouijaDetails.participantCount > 0 && (
                    <button
                      className="btn btn-accent btn-lg gap-2"
                      onClick={handleFinalizeOuija}
                      disabled={isFinalizing}
                    >
                      {isFinalizing ? (
                        <span className="loading loading-spinner"></span>
                      ) : (
                        <SparklesIcon className="h-6 w-6" />
                      )}
                      Finalize Ouija Board
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RitualPage;
