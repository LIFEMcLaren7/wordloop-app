import ExpoModulesCore
import UIKit

public final class WordloopWaveModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WordloopWave")
    View(WaveView.self) {
      AsyncFunction("start") { (view: WaveView, paths: [String], columns: Int, duration: Double) in
        view.animate(paths, columns: columns, duration: duration)
      }
    }
  }
}

final class WaveView: ExpoView {
  func animate(_ paths: [String], columns: Int, duration: Double) {
    let images = paths.compactMap { path -> CGImage? in
      let file = path.hasPrefix("file:") ? URL(string: path)?.path : path
      guard let file else { return nil }
      return UIImage(contentsOfFile: file)?.cgImage
    }
    guard images.count == 2, columns > 1, duration > 0, !bounds.isEmpty else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    defer { CATransaction.commit() }
    layer.sublayers?.forEach { $0.removeFromSuperlayer() }
    backgroundColor = UIColor(red: 248/255, green: 245/255, blue: 233/255, alpha: 1)
    let width = bounds.width / CGFloat(columns)
    let rows = Int(ceil(bounds.height / width))
    let height = bounds.height / CGFloat(rows)
    let now = layer.convertTime(CACurrentMediaTime(), from: nil)
    let angles = [0.0, 3, 12, 26, 45, 66, 82, 90, 87, 90]
    let spin = CAKeyframeAnimation(keyPath: "transform")
    spin.duration = duration * 0.4
    spin.fillMode = .backwards
    spin.values = angles.map { angle -> NSValue in
      let radians = angle * .pi / 180
      let scale = (1 - 0.035 * sin(2 * radians)) / (cos(radians) + sin(radians))
      var t = CATransform3DMakeScale(scale, 1 - 0.1 * sin(2 * radians), scale)
      t = CATransform3DRotate(t, -0.10 * sin(2 * radians), 1, 0, 0)
      return NSValue(caTransform3D: CATransform3DRotate(t, -radians, 0, 1, 0))
    }
    for row in 0..<rows {
      for col in 0..<columns {
        let cube = CATransformLayer()
        let x = CGFloat(col) * width
        let y = CGFloat(row) * height
        cube.frame = CGRect(x: x, y: y, width: width, height: height)
        layer.addSublayer(cube)
        let rect = CGRect(x: x / bounds.width, y: y / bounds.height,
                          width: width / bounds.width, height: height / bounds.height)
        let start = now + duration * 0.6 * Double(row + col) / Double(rows + columns - 2)
        for side in 0...1 {
          // Both faces reference the original page textures, with no per-tile copies.
          let face = CALayer()
          face.frame = cube.bounds
          let crack = CAKeyframeAnimation(keyPath: "borderWidth")
          crack.values = [0.0, 0.65, 0.65, 0.0]
          crack.keyTimes = [0, 0.08, 0.92, 1]
          crack.duration = duration
          crack.beginTime = now
          face.borderColor = UIColor(white: 0.12, alpha: 0.45).cgColor
          face.add(crack, forKey: "seam")
          face.contents = images[side]
          face.contentsRect = rect
          face.isDoubleSided = false
          let rotation = CATransform3DMakeRotation(CGFloat(side) * .pi / 2, 0, 1, 0)
          face.transform = CATransform3DTranslate(rotation, 0, 0, width / 2)
          let shade = CALayer()
          shade.frame = face.bounds
          shade.backgroundColor = UIColor.black.cgColor
          shade.opacity = side == 0 ? 0.32 : 0
          let light = CABasicAnimation(keyPath: "opacity")
          light.fromValue = side == 0 ? 0.0 : 0.42
          light.toValue = shade.opacity
          light.beginTime = start
          light.duration = spin.duration * 0.8
          light.fillMode = .backwards
          shade.add(light, forKey: "shade")
          face.addSublayer(shade)
          cube.addSublayer(face)
        }
        cube.transform = CATransform3DMakeRotation(-.pi / 2, 0, 1, 0)
        spin.beginTime = start
        cube.add(spin, forKey: "flip")
      }
    }
  }
}
