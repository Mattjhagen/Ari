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

@available(iOS 26, *)
@Generable(description: "One coaching recommendation grounded in an exact transcript quote")
struct OnDeviceCoachingItem {
  @Guide(description: "The action the representative should take")
  var action: String

  @Guide(description: "Why this action follows from the transcript")
  var rationale: String

  @Guide(description: "Exact contiguous quote copied from the transcript. Empty if no quote supports this item.")
  var evidenceQuote: String
}

@available(iOS 26, *)
@Generable(description: "Structured field-session analysis taken only from a sales conversation transcript")
struct OnDeviceSessionAnalysis {
  @Guide(description: "A short factual summary of the conversation")
  var summary: String

  @Guide(description: "Commercial outcome. One of: successful_sale, interested_prospect, follow_up_requested, declined_offer, no_answer, inconclusive, unknown")
  var outcome: String

  @Guide(description: "Key points that appear in the transcript")
  var keyPoints: [String]

  @Guide(description: "Customer objections that appear in the transcript")
  var objections: [String]

  @Guide(description: "Agreed or proposed next steps that appear in the transcript")
  var nextSteps: [String]

  @Guide(description: "Actionable coaching items. Each evidenceQuote must be an exact contiguous quote from the transcript.")
  var coaching: [OnDeviceCoachingItem]
}
#endif

enum OnDeviceLanguageModel {
  private static let summaryInstructions = """
  Extract structured field-coaching notes from a sales conversation transcript.
  Use only facts that appear in the transcript.
  If the transcript does not mention objections or next steps, return empty arrays for those fields.
  Do not invent names, prices, dates, or commitments.
  """

  private static let analysisInstructions = """
  Analyze this sales conversation using only the transcript as evidence.
  Do not invent customer facts, outcomes, commitments, quotes, objections, product information, or next steps.
  outcome must be one of: successful_sale, interested_prospect, follow_up_requested, declined_offer, no_answer, inconclusive, unknown.
  Use unknown or inconclusive when the transcript does not support a stronger commercial outcome.
  Every coaching evidenceQuote must be copied verbatim as a contiguous substring of the transcript.
  If a coaching item has no supporting quote, leave evidenceQuote empty.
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

  static func analyzeSession(transcript: String) async throws -> [String: Any] {
    guard #available(iOS 26, *) else {
      throw OnDeviceException("On-device session analysis requires iOS 26 or later.")
    }
#if canImport(FoundationModels)
    return try await analyzeOnSupportedOS(transcript: transcript)
#else
    throw OnDeviceException("FoundationModels is not present in this SDK.")
#endif
  }

#if canImport(FoundationModels)
  @available(iOS 26, *)
  private static func requireAvailableModel() throws -> SystemLanguageModel {
    let model = SystemLanguageModel.default
    switch model.availability {
    case .available:
      return model
    case .unavailable(.deviceNotEligible):
      throw OnDeviceException("This device is not eligible for Apple Intelligence.")
    case .unavailable(.appleIntelligenceNotEnabled):
      throw OnDeviceException("Apple Intelligence is turned off in Settings.")
    case .unavailable(.modelNotReady):
      throw OnDeviceException("The on-device language model is not ready yet.")
    @unknown default:
      throw OnDeviceException("SystemLanguageModel is unavailable.")
    }
  }

  @available(iOS 26, *)
  private static func boundedTranscript(_ transcript: String) throws -> String {
    let trimmed = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      throw OnDeviceException("A transcript is required.")
    }
    if trimmed.count > 200_000 {
      throw OnDeviceException("The transcript exceeds the on-device bound.")
    }
    return trimmed
  }

  @available(iOS 26, *)
  private static func summarizeOnSupportedOS(transcript: String) async throws -> [String: Any] {
    let trimmed = try boundedTranscript(transcript)
    let model = try requireAvailableModel()
    let contextSize = model.contextSize
    let chunks = chunkTranscript(trimmed, maxChars: characterBudget(contextSize: contextSize, reservedTokens: 1_200))
    var notes: [OnDeviceConversationNotes] = []
    notes.reserveCapacity(chunks.count)
    for (index, chunk) in chunks.enumerated() {
      let session = LanguageModelSession(model: model, instructions: summaryInstructions)
      let prompt = chunks.count == 1
        ? "Transcript:\n\(chunk)"
        : "This is part \(index + 1) of \(chunks.count) of a longer transcript. Extract notes only from this part.\nTranscript:\n\(chunk)"
      do {
        notes.append(try await session.respond(to: prompt, generating: OnDeviceConversationNotes.self).content)
      } catch {
        throw OnDeviceException(error.localizedDescription)
      }
    }
    let merged: OnDeviceConversationNotes
    if notes.count == 1 {
      merged = notes[0]
    } else {
      merged = try await mergeNotes(notes, model: model)
    }
    return [
      "summary": merged.summary,
      "keyPoints": merged.keyPoints,
      "objections": merged.objections,
      "nextSteps": merged.nextSteps,
      "chunkCount": chunks.count,
      "contextSize": contextSize,
      "provenance": [
        "engine": "SystemLanguageModel",
        "onDevice": true,
        "chunkCount": chunks.count,
        "contextSize": contextSize,
      ],
    ]
  }

  @available(iOS 26, *)
  private static func analyzeOnSupportedOS(transcript: String) async throws -> [String: Any] {
    let trimmed = try boundedTranscript(transcript)
    let model = try requireAvailableModel()
    let contextSize = model.contextSize
    let chunks = chunkTranscript(trimmed, maxChars: characterBudget(contextSize: contextSize, reservedTokens: 1_800))
    var parts: [OnDeviceSessionAnalysis] = []
    parts.reserveCapacity(chunks.count)
    for (index, chunk) in chunks.enumerated() {
      let session = LanguageModelSession(model: model, instructions: analysisInstructions)
      let prompt = chunks.count == 1
        ? "Transcript:\n\(chunk)"
        : "This is part \(index + 1) of \(chunks.count) of a longer transcript. Analyze only this part. evidenceQuote values must appear in this part.\nTranscript:\n\(chunk)"
      do {
        parts.append(try await session.respond(to: prompt, generating: OnDeviceSessionAnalysis.self).content)
      } catch {
        throw OnDeviceException(error.localizedDescription)
      }
    }
    let merged: OnDeviceSessionAnalysis
    if parts.count == 1 {
      merged = parts[0]
    } else {
      merged = try await mergeAnalysis(parts, model: model)
    }
    return [
      "summary": merged.summary,
      "outcome": merged.outcome,
      "keyPoints": merged.keyPoints,
      "objections": merged.objections,
      "nextSteps": merged.nextSteps,
      "coaching": merged.coaching.map { item in
        [
          "action": item.action,
          "rationale": item.rationale,
          "evidenceQuote": item.evidenceQuote,
        ]
      },
      "chunkCount": chunks.count,
      "contextSize": contextSize,
      "provenance": [
        "engine": "SystemLanguageModel",
        "onDevice": true,
        "chunkCount": chunks.count,
        "contextSize": contextSize,
      ],
    ]
  }

  @available(iOS 26, *)
  private static func mergeNotes(_ notes: [OnDeviceConversationNotes], model: SystemLanguageModel) async throws -> OnDeviceConversationNotes {
    let payload = notes.enumerated().map { index, item in
      """
      Part \(index + 1):
      summary: \(item.summary)
      keyPoints: \(item.keyPoints.joined(separator: " | "))
      objections: \(item.objections.joined(separator: " | "))
      nextSteps: \(item.nextSteps.joined(separator: " | "))
      """
    }.joined(separator: "\n\n")
    let session = LanguageModelSession(model: model, instructions: summaryInstructions)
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
  private static func mergeAnalysis(_ parts: [OnDeviceSessionAnalysis], model: SystemLanguageModel) async throws -> OnDeviceSessionAnalysis {
    let payload = parts.enumerated().map { index, item in
      let coaching = item.coaching.map { "\($0.action) | \($0.rationale) | quote: \($0.evidenceQuote)" }.joined(separator: " || ")
      return """
      Part \(index + 1):
      summary: \(item.summary)
      outcome: \(item.outcome)
      keyPoints: \(item.keyPoints.joined(separator: " | "))
      objections: \(item.objections.joined(separator: " | "))
      nextSteps: \(item.nextSteps.joined(separator: " | "))
      coaching: \(coaching)
      """
    }.joined(separator: "\n\n")
    let session = LanguageModelSession(model: model, instructions: analysisInstructions)
    do {
      return try await session.respond(
        to: "Merge these partial session analyses into one. Keep only facts and quotes present in the parts. Deduplicate similar items. Preserve exact quotes.\n\n\(payload)",
        generating: OnDeviceSessionAnalysis.self
      ).content
    } catch {
      throw OnDeviceException(error.localizedDescription)
    }
  }

  static func characterBudget(contextSize: Int, reservedTokens: Int = 1_200) -> Int {
    let usableTokens = max(512, contextSize - reservedTokens)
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
