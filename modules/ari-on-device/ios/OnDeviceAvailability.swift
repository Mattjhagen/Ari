import Foundation
import Speech
#if canImport(FoundationModels)
import FoundationModels
#endif

enum OnDeviceAvailability {
  static func report() async -> [String: Any] {
    var report: [String: Any] = [
      "platform": "ios",
      "osVersion": ProcessInfo.processInfo.operatingSystemVersionString,
    ]

    if #available(iOS 26, *) {
      report["speech"] = await speechAvailability()
      report["languageModel"] = languageModelAvailability()
    } else {
      let detail = "On-device SpeechTranscriber and SystemLanguageModel require iOS 26 or later."
      report["speech"] = [
        "available": false,
        "reason": "os_too_old",
        "detail": detail,
      ]
      report["languageModel"] = [
        "available": false,
        "reason": "os_too_old",
        "detail": detail,
      ]
    }

    return report
  }

  @available(iOS 26, *)
  private static func speechAvailability() async -> [String: Any] {
    if !SpeechTranscriber.isAvailable {
      return [
        "available": false,
        "reason": "speech_transcriber_unavailable",
        "detail": "SpeechTranscriber is not available on this device.",
      ]
    }

    let supported = await SpeechTranscriber.supportedLocales.map(\.identifier).sorted()
    let installed = await SpeechTranscriber.installedLocales.map(\.identifier).sorted()
    let locale = await SpeechTranscriber.supportedLocale(equivalentTo: Locale.current) ?? Locale(identifier: "en-US")
    let transcriber = SpeechTranscriber(locale: locale, preset: .timeIndexedProgressiveTranscription)
    let status = await AssetInventory.status(forModules: [transcriber])
    var payload: [String: Any] = [
      "available": status != .unsupported,
      "detail": detailForAssetStatus(status, locale: locale.identifier),
      "supportedLocales": supported,
      "installedLocales": installed,
      "assetStatus": assetStatusName(status),
      "preferredLocale": locale.identifier,
    ]
    if status == .unsupported {
      payload["reason"] = reasonForAssetStatus(status)
    }
    return payload
  }

  @available(iOS 26, *)
  private static func languageModelAvailability() -> [String: Any] {
#if canImport(FoundationModels)
    let model = SystemLanguageModel.default
    switch model.availability {
    case .available:
      return [
        "available": true,
        "detail": "SystemLanguageModel is available.",
        "contextSize": model.contextSize,
      ]
    case .unavailable(.deviceNotEligible):
      return [
        "available": false,
        "reason": "device_not_eligible",
        "detail": "This device is not eligible for Apple Intelligence.",
      ]
    case .unavailable(.appleIntelligenceNotEnabled):
      return [
        "available": false,
        "reason": "apple_intelligence_off",
        "detail": "Apple Intelligence is turned off in Settings.",
      ]
    case .unavailable(.modelNotReady):
      return [
        "available": false,
        "reason": "model_not_ready",
        "detail": "The on-device language model is not ready yet. It may still be downloading.",
      ]
    @unknown default:
      return [
        "available": false,
        "reason": "unavailable",
        "detail": "SystemLanguageModel reported an unrecognized unavailable state.",
      ]
    }
#else
    return [
      "available": false,
      "reason": "unavailable",
      "detail": "FoundationModels is not present in this SDK.",
    ]
#endif
  }

  @available(iOS 26, *)
  private static func assetStatusName(_ status: AssetInventory.Status) -> String {
    switch status {
    case .unsupported: return "unsupported"
    case .downloading: return "downloading"
    case .supported: return "supported"
    case .installed: return "installed"
    @unknown default: return "unknown"
    }
  }

  @available(iOS 26, *)
  private static func reasonForAssetStatus(_ status: AssetInventory.Status) -> String {
    switch status {
    case .unsupported: return "locale_unsupported"
    case .downloading: return "asset_downloading"
    case .supported: return "asset_not_installed"
    case .installed: return "unavailable"
    @unknown default: return "unavailable"
    }
  }

  @available(iOS 26, *)
  private static func detailForAssetStatus(_ status: AssetInventory.Status, locale: String) -> String {
    switch status {
    case .unsupported:
      return "SpeechTranscriber does not support locale \(locale) on this device."
    case .downloading:
      return "The speech locale asset for \(locale) is still downloading."
    case .supported:
      return "The speech locale asset for \(locale) is available to download."
    case .installed:
      return "The speech locale asset for \(locale) is installed."
    @unknown default:
      return "Speech locale asset status for \(locale) is unrecognized."
    }
  }
}
