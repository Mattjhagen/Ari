import AVFoundation
import CoreMedia
import Foundation
import Speech

enum OnDeviceSpeech {
  static func transcribeFile(uri: String, localeIdentifier: String?) async throws -> [String: Any] {
    guard #available(iOS 26, *) else {
      throw OnDeviceException("On-device transcription requires iOS 26 or later.")
    }
    return try await transcribeFileOnSupportedOS(uri: uri, localeIdentifier: localeIdentifier)
  }

  @available(iOS 26, *)
  private static func transcribeFileOnSupportedOS(uri: String, localeIdentifier: String?) async throws -> [String: Any] {
    guard SpeechTranscriber.isAvailable else {
      throw OnDeviceException("SpeechTranscriber is not available on this device.")
    }

    let authorization = await requestSpeechAuthorization()
    switch authorization {
    case .authorized:
      break
    case .denied:
      throw OnDeviceException("Speech recognition permission was denied. Enable it in Settings to transcribe on this device.")
    case .restricted:
      throw OnDeviceException("Speech recognition is restricted on this device.")
    case .notDetermined:
      throw OnDeviceException("Speech recognition permission was not determined.")
    @unknown default:
      throw OnDeviceException("Speech recognition permission is unavailable.")
    }

    let requested = Locale(identifier: localeIdentifier?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false ? localeIdentifier! : Locale.current.identifier)
    guard let locale = await SpeechTranscriber.supportedLocale(equivalentTo: requested) else {
      throw OnDeviceException("SpeechTranscriber does not support locale \(requested.identifier) on this device.")
    }

    let transcriber = SpeechTranscriber(
      locale: locale,
      transcriptionOptions: [],
      reportingOptions: [],
      attributeOptions: [.audioTimeRange]
    )

    if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
      try await request.downloadAndInstall()
    }

    let fileURL = try fileURL(from: uri)
    let audioFile = try AVAudioFile(forReading: fileURL)
    let durationMs = durationMilliseconds(audioFile)
    if durationMs <= 0 {
      throw OnDeviceException("The audio file has no measurable duration.")
    }

    let analyzer = SpeechAnalyzer(modules: [transcriber])
    let resultsTask = Task { () -> (text: String, segments: [[String: Any]]) in
      var parts: [String] = []
      var segments: [[String: Any]] = []
      for try await result in transcriber.results {
        guard result.isFinal else { continue }
        let text = String(result.text.characters).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { continue }
        parts.append(text)
        let startMs = milliseconds(result.range.start)
        let rawEndMs = milliseconds(CMTimeAdd(result.range.start, result.range.duration))
        let endMs = min(max(rawEndMs, startMs + 1), durationMs + 1000)
        segments.append([
          "startMs": startMs,
          "endMs": endMs,
          "text": text,
        ])
      }
      return (parts.joined(separator: " "), segments)
    }

    do {
      if let lastSample = try await analyzer.analyzeSequence(from: audioFile) {
        try await analyzer.finalizeAndFinish(through: lastSample)
      } else {
        try await analyzer.finalizeAndFinishThroughEndOfInput()
      }
      let output = try await resultsTask.value
      if output.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
        throw OnDeviceException("SpeechTranscriber returned an empty transcript.")
      }
      return [
        "text": output.text,
        "segments": output.segments,
        "locale": locale.identifier,
        "durationMs": durationMs,
        "provenance": [
          "engine": "SpeechTranscriber",
          "onDevice": true,
          "locale": locale.identifier,
        ],
      ]
    } catch {
      await analyzer.cancelAndFinishNow()
      resultsTask.cancel()
      if error is OnDeviceException { throw error }
      throw OnDeviceException(error.localizedDescription)
    }
  }

  private static func requestSpeechAuthorization() async -> SFSpeechRecognizerAuthorizationStatus {
    await withCheckedContinuation { continuation in
      SFSpeechRecognizer.requestAuthorization { status in
        continuation.resume(returning: status)
      }
    }
  }

  private static func fileURL(from uri: String) throws -> URL {
    let trimmed = uri.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
      throw OnDeviceException("A local audio file URI is required.")
    }
    if trimmed.hasPrefix("file:") {
      guard let url = URL(string: trimmed) else {
        throw OnDeviceException("The audio file URI is not a valid file URL.")
      }
      return url
    }
    return URL(fileURLWithPath: trimmed)
  }

  private static func durationMilliseconds(_ audioFile: AVAudioFile) -> Int {
    let sampleRate = audioFile.processingFormat.sampleRate
    guard sampleRate > 0 else { return 0 }
    return Int((Double(audioFile.length) / sampleRate * 1000).rounded())
  }

  private static func milliseconds(_ time: CMTime) -> Int {
    guard time.isValid && !time.isIndefinite else { return 0 }
    return max(0, Int((CMTimeGetSeconds(time) * 1000).rounded()))
  }
}
