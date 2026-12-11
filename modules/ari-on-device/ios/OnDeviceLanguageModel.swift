import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

#if canImport(FoundationModels)
@available(iOS 26, *)
@Generable(description: "Structured coaching notes taken only from a sales conversation transcript")
struct OnDeviceConversationNotes {
  @Guide(description: "A short factual summary of the conversation")
  var summary: String

  @Guide(description: "Key points that appear in the transcript")
  var keyPoints: [String]

  @Guide(description: "Customer objections that appear in the transcript")
  var objections: [String]

  @Guide(description: "Agreed or proposed next steps that appear in the transcript")
  var nextSteps: [String]
}
#endif

enum OnDeviceLanguageModel {
  private static let instructions = """
  Extract structured field-coaching notes from a sales conversation transcript.
  Use only facts that appear in the transcript.
  If the transcript does not mention objections or next steps, return empty arrays for those fields.
  Do not invent names, prices, dates, or commitments.
  """

  static func summarize(transcript: String) async throws -> [String: Any] {
    guard #available(iOS 26, *) else {
      throw OnDeviceException("On-device summarization requires iOS 26 or later.")
    }
#if canImport(FoundationModels)
    return try await summarizeOnSupportedOS(transcript: transcript)
#else
    throw OnDeviceException("FoundationModels is not present in this SDK.")
#endif
  }

#if canImport(FoundationModels)
  @available(iOS 26, *)
  private static func summarizeOnSupportedOS(transcript: String) async throws -> [String: Any] {
    let trimmed = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      throw OnDeviceException("A transcript is required to summarize.")
    }
    if trimmed.count > 200_000 {
      throw OnDeviceException("The transcript exceeds the on-device summarization bound.")
    }

    let model = SystemLanguageModel.default
    switch model.availability {
    case .available:
      break
    case .unavailable(.deviceNotEligible):
      throw OnDeviceException("This device is not eligible for Apple Intelligence.")
    case .unavailable(.appleIntelligenceNotEnabled):
      throw OnDeviceException("Apple Intelligence is turned off in Settings.")
    case .unavailable(.modelNotReady):
      throw OnDeviceException("The on-device language model is not ready yet.")
    @unknown default:
      throw OnDeviceException("SystemLanguageModel is unavailable.")
    }

    let maxChars = chunkCharacterBudget(contextSize: model.contextSize)
    let chunks = chunkTranscript(trimmed, maxChars: maxChars)
    var notes: [OnDeviceConversationNotes] = []
    notes.reserveCapacity(chunks.count)
    for (index, chunk) in chunks.enumerated() {
      let session = LanguageModelSession(model: model, instructions: instructions)
      let prompt = chunks.count == 1
        ? "Transcript:\n\(chunk)"
        : "This is part \(index + 1) of \(chunks.count) of a longer transcript. Extract notes only from this part.\nTranscript:\n\(chunk)"
      do {
        let response = try await session.respond(to: prompt, generating: OnDeviceConversationNotes.self)
        notes.append(response.content)
      } catch {
        throw OnDeviceException(error.localizedDescription)
      }
    }

    let merged: OnDeviceConversationNotes
    if notes.count == 1 {
      merged = notes[0]
    } else {
      merged = try await merge(notes: notes, model: model)
    }

    return [
      "summary": merged.summary,
      "keyPoints": merged.keyPoints,
      "objections": merged.objections,
      "nextSteps": merged.nextSteps,
      "chunkCount": chunks.count,
      "provenance": [
        "engine": "SystemLanguageModel",
        "onDevice": true,
        "chunkCount": chunks.count,
      ],
    ]
  }

  @available(iOS 26, *)
  private static func merge(notes: [OnDeviceConversationNotes], model: SystemLanguageModel) async throws -> OnDeviceConversationNotes {
    let payload = notes.enumerated().map { index, item in
      """
      Part \(index + 1):
      summary: \(item.summary)
      keyPoints: \(item.keyPoints.joined(separator: " | "))
      objections: \(item.objections.joined(separator: " | "))
      nextSteps: \(item.nextSteps.joined(separator: " | "))
      """
    }.joined(separator: "\n\n")
    let session = LanguageModelSession(model: model, instructions: instructions)
    do {
      return try await session.respond(
        to: "Merge these partial coaching notes into one. Keep only facts present in the parts. Deduplicate similar items.\n\n\(payload)",
        generating: OnDeviceConversationNotes.self
      ).content
    } catch {
      throw OnDeviceException(error.localizedDescription)
    }
  }

  @available(iOS 26, *)
  private static func chunkCharacterBudget(contextSize: Int) -> Int {
    let reserved = 1_200
    let usableTokens = max(512, contextSize - reserved)
    return max(2_000, usableTokens * 4)
  }

  static func chunkTranscript(_ text: String, maxChars: Int) -> [String] {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard trimmed.count > maxChars else { return [trimmed] }
    var chunks: [String] = []
    var remaining = trimmed[...]
    while !remaining.isEmpty {
      if remaining.count <= maxChars {
        chunks.append(String(remaining))
        break
      }
      let windowEnd = remaining.index(remaining.startIndex, offsetBy: maxChars)
      let window = remaining[..<windowEnd]
      let breakIndex = window.lastIndex(where: { $0 == "\n" || $0 == "." || $0 == "?" || $0 == "!" })
      let end: String.Index
      if let breakIndex, breakIndex > remaining.startIndex {
        end = remaining.index(after: breakIndex)
      } else {
        end = windowEnd
      }
      let chunk = remaining[..<end].trimmingCharacters(in: .whitespacesAndNewlines)
      if chunk.isEmpty {
        chunks.append(String(remaining.prefix(maxChars)))
        remaining = remaining.dropFirst(maxChars)
      } else {
        chunks.append(chunk)
        remaining = remaining[end...].trimmingCharacters(in: .whitespacesAndNewlines)[...]
      }
    }
    return chunks
  }
#endif
}
