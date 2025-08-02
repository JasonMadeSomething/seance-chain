import { notification } from "./scaffold-eth";
import { getTargetNetworks } from "./scaffold-eth/networks";

/**
 * Generates metadata for an Ouija NFT
 * @param ouijaId The ID of the ouija session
 * @param question The question asked in the ouija session
 * @param finalMessage The final message from the ouija session
 * @param initiator The address of the initiator
 * @param participantCount The number of participants
 * @param timestamp The timestamp of the ouija session
 * @returns The metadata object
 */
export const generateOuijaNFTMetadata = (
  ouijaId: bigint,
  question: string,
  finalMessage: string,
  initiator: string,
  participantCount: bigint,
  timestamp: bigint
) => {
  // Generate a unique name for the NFT
  const nftName = `Ouija Session #${ouijaId.toString()}`;
  
  // Generate a description for the NFT
  const description = `Question: "${question}"\n\nSpirits' Answer: "${finalMessage}"\n\nInitiated by ${initiator} with ${participantCount.toString()} participants on ${new Date(Number(timestamp) * 1000).toLocaleString()}`;
  
  // Generate attributes for the NFT
  const attributes = [
    {
      trait_type: "Question",
      value: question,
    },
    {
      trait_type: "Answer",
      value: finalMessage,
    },
    {
      trait_type: "Participants",
      value: participantCount.toString(),
    },
    {
      trait_type: "Date",
      value: new Date(Number(timestamp) * 1000).toLocaleDateString(),
    },
  ];
  
  // Generate the metadata object
  const metadata = {
    name: nftName,
    description,
    image: generateNFTImageUrl(ouijaId.toString(), question, finalMessage),
    attributes,
  };
  
  return metadata;
};

/**
 * Generates an SVG image for an NFT with the question and answer
 * @param ouijaId The ID of the ouija session
 * @param question The question asked in the ouija session
 * @param finalMessage The final message from the ouija session
 * @returns The SVG image as a data URI
 */
export const generateNFTImageUrl = (ouijaId: string, question: string, finalMessage: string) => {
  // Sanitize inputs to prevent XSS in SVG
  const sanitizeText = (text: string) => {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  };

  const sanitizedQuestion = sanitizeText(question);
  const sanitizedAnswer = sanitizeText(finalMessage);
  
  // Create SVG with the question and answer
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
    <rect width="800" height="600" fill="#1a1a2e" />
    <text x="50" y="80" font-family="Arial" font-size="32" fill="#ffffff" font-weight="bold">Ouija Session #${ouijaId}</text>
    
    <text x="50" y="150" font-family="Arial" font-size="24" fill="#ffffff" font-weight="bold">Q:</text>
    <foreignObject x="90" y="130" width="660" height="150">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: Arial; font-size: 24px; color: #ffffff; overflow-wrap: break-word;">
        ${sanitizedQuestion}
      </div>
    </foreignObject>
    
    <text x="50" y="300" font-family="Arial" font-size="24" fill="#ffffff" font-weight="bold">A:</text>
    <foreignObject x="90" y="280" width="660" height="250">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: Arial; font-size: 24px; color: #ffffff; overflow-wrap: break-word;">
        ${sanitizedAnswer}
      </div>
    </foreignObject>
    
    <text x="400" y="550" font-family="Arial" font-size="16" fill="#ffffff" text-anchor="middle">Seance Chain - Ouija Board NFT</text>
  </svg>`;
  
  // Convert SVG to data URI
  const svgBase64 = btoa(svg);
  return `data:image/svg+xml;base64,${svgBase64}`;
};

/**
 * Handles metadata storage based on the environment
 * In development, it returns a data URI with the metadata
 * In production, it would upload to IPFS (currently simulated)
 * @param metadata The metadata to upload
 * @returns The URI of the metadata (data URI or IPFS URI)
 */
export const uploadMetadataToIPFS = async (metadata: any): Promise<string> => {
  try {
    // Get the current network to determine if we're in development or production
    const targetNetworks = getTargetNetworks();
    // Check if we're targeting the hardhat network (local development)
    const isDevelopment = targetNetworks.some(network => network.id === 31337);
    
    if (isDevelopment) {
      // In development, return a data URI with the metadata
      console.log("Development environment detected. Using data URI for metadata.");
      const jsonString = JSON.stringify(metadata, null, 2);
      const base64Metadata = btoa(jsonString);
      return `data:application/json;base64,${base64Metadata}`;
    } else {
      // In production, we would upload to IPFS
      // For now, we'll simulate this by returning a fake IPFS URI
      console.log("Production environment detected. Simulating IPFS upload.");
      
      // Simulate a delay for the upload
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Generate a fake IPFS hash based on the metadata
      const fakeHash = btoa(JSON.stringify(metadata)).substring(0, 46).replace(/[+/=]/g, '');
      
      // In a real implementation, you would use a service like Pinata or Infura
      // Example with Pinata (would require pinata-sdk to be installed):
      // const pinataResponse = await pinata.pinJSONToIPFS(metadata);
      // return `ipfs://${pinataResponse.IpfsHash}`;
      
      return `ipfs://${fakeHash}`;
    }
  } catch (error) {
    console.error("Error handling metadata:", error);
    notification.error("Failed to process NFT metadata");
    throw error;
  }
};

/**
 * Prepares metadata for an Ouija NFT and uploads it to IPFS
 * @param ouijaDetails The details of the ouija session
 * @returns The IPFS URI of the uploaded metadata
 */
export const prepareAndUploadMetadata = async (ouijaDetails: {
  id: bigint;
  question: string;
  initiator: string;
  participantCount: bigint;
  finalMessage: string;
  startTime: bigint;
}): Promise<string> => {
  try {
    // Generate the metadata
    const metadata = generateOuijaNFTMetadata(
      ouijaDetails.id,
      ouijaDetails.question,
      ouijaDetails.finalMessage,
      ouijaDetails.initiator,
      ouijaDetails.participantCount,
      ouijaDetails.startTime
    );
    
    // Upload the metadata to IPFS
    const ipfsUri = await uploadMetadataToIPFS(metadata);
    
    return ipfsUri;
  } catch (error) {
    console.error("Error preparing and uploading metadata:", error);
    notification.error("Failed to prepare NFT metadata");
    throw error;
  }
};
