import 'package:flutter_test/flutter_test.dart';
import 'package:zars_brain_flutter/main.dart';

void main() {
  testWidgets('Zar\'s Brain app builds cleanly', (WidgetTester tester) async {
    await tester.pumpWidget(const ZarsBrainApp());
    expect(find.byType(ZarsBrainApp), findsOneWidget);
  });
}
